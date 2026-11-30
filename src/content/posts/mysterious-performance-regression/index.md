---
title: "Down the Rabbit Hole: A Performance Regression Mystery"
description: "Kong Gateway's nightly benchmark caught a 10% drop in requests per second. Bisecting and flamegraphs led to a router cache-key refactor, and LuaJIT's trace log showed why: a closure created per request aborted JIT compilation."
editorNote: "Moved from konghq.com/blog. On the move we removed a link to Kong's job openings and fixed the quotes in two router expressions. The technical content is unchanged."
date: 2024-04-15
authors: [qiqi-zhang]
tags: [performance, luajit, debugging]
featured: true
origin:
  url: https://konghq.com/blog/engineering/mysterious-performance-regression
---
## How does Kong Engineering approach Gateway performance benchmarks?

At Kong, we take the robustness and performance of our gateway product seriously, dedicating ourselves to maintaining high standards through a robust internal benchmark framework and infrastructure. Our setup includes a dedicated bare metal cluster for running performance tests, seamlessly integrated into our CI/CD process. Moreover, we conduct extensive performance testing for each major, minor, and patch release candidate. While this thorough approach aims to prevent significant performance regressions, we remain agile, ready to address and optimize potential regressions in performance as they arise in upcoming releases.

Below is a simplified overview of our benchmarking infrastructure:

![Benchmark setup: one bare-metal machine runs Kong Gateway, an upstream vanilla Nginx and the NIC, each pinned to its own CPU core with turbo boost disabled. A second bare-metal machine runs the wrk or wrk2 load generator over a private network.](./image2-7.png)

Let's use the nightly benchmark as a case study to illustrate a segment of our benchmarking workflow.

![Nightly workflow: an automatic trigger runs the test suite against the nightly build on the bare-metal cluster. The small nightly sample is stored, and a hypothesis test compares it with a large sample for the latest release, fetched from persistent storage, to pass or fail the run.](./image7.jpg)

A scheduled cron job activates the nightly test suites and initiates the bare metal cluster. For each suite, we obtain a small sample size nightly and compare it against a larger sample size from the latest release. [Statistical hypothesis testing](https://en.wikipedia.org/wiki/Statistical_hypothesis_test) is then applied to these results to identify potential performance regression.

## Performance regression before the release

In a recent release cycle, we detected a regression of approximately 10% in Requests Per Second (RPS) within the development branch. Initial quick benchmarks confirmed this regression. Furthermore, the performance regression can be reproduced even under the simplest configuration which suggests it is caused by changes in fundamental performance characteristics to our core proxy path.

Subsequently, we executed a series of rapid benchmarks, employing binary search on a range of commits to identify the problematic one. This led us to pinpoint the slow commit, which involved refactoring the algorithm for generating cache keys in the router.

## How does the Kong Gateway router work?

The router, a central component of the Kong Gateway, is configured by customers using a specific format. This configuration directs how the Kong Gateway matches each incoming request with pre-established routes, services, and plugins. Starting with Kong Gateway 3.0, we've redesigned a [clean sheet implementation of our router](https://github.com/Kong/atc-router) in Rust, achieving greater CPU and memory efficiency as well as enhanced flexibility. More descriptions of how our new router works can be found inside our [router documentation](https://docs.konghq.com/gateway/latest/reference/expressions-language/).

## Why refactor the cache key algorithm?

Router matching represents one of the most resource-intensive operations within our core proxy path. To mitigate the computational costs associated with evaluating thousands of routes each time when a request comes in, we've implemented a caching mechanism. This allows us, in certain cases, to bypass the router-matching process entirely.

```lua
  local cache_key = (req_method  or "") .. "|" ..
                    (req_uri     or "") .. "|" ..
                    (req_host    or "") .. "|" ..
                    (sni         or "") .. "|" ..
                    (headers_key or "") .. "|" ..
                    (queries_key or "")
```

The previous algorithm consolidated all conditions into a single cache key. While accurate, this approach is not as efficient as it could be as not all customers utilize every condition simultaneously. Suppose the operator only configured routes that match against the incoming request path, the above caching algorithm will not be able to utilize cached results for requests that have the same path but different header values.

So in the 3.6 development cycle, we decided to refactor the algorithm to make it more efficient utilizing the knowledge of used fields from our new router, now it only uses the configured conditions to generate the cache key.

For instance, consider two routes configured by customers using the following expression:

```text
http.path == "/example" && http.headers.x_foo == "foo"
```

```text
http.host == "example.com"
```

The resulting cache key would appear as follows (where the value gets dynamically filled with actual values from the incoming request):

```text
http.path:<value>|http.headers.x_foo:<value>|http.host:<value>
```

Thanks to the new Rust-based router's awareness of all conditions utilized across routes, it achieves more efficient cache key generating and higher hit ratio in the router cache which (should) translate to higher RPS and less resource usage.

With the cache key rework commit identified and the rationale behind it understood, we then performed some profiling on this specific codepath.

## Profiling

We produced [flamegraphs](https://www.brendangregg.com/flamegraphs.html) before and after the identified slow commit using profilers, including our proprietary built-in LuaJIT profiler.

### timer-based flamegraph

The timer-based flamegraph is generated by the handler of a repeatable timer, it collects stacktraces of code being executed at short intervals, and the result represents a probabilistic view into the percent of time LuaJIT spent on executing each codepath.

![Timer-based flamegraph before the cache key rework. The access phase, under kong/init.lua:1236 and runloop/handler.lua:1225, takes most of the samples, and no router frames stand out.](./image8-2.png)

_Before the cache key algorithm rework_

![Timer-based flamegraph after the rework, with a search for route highlighting frames under kong/router/atc.lua in the access phase. The search matches 13.3% of samples.](./image9-2.png)

_After the cache key algorithm rework_

We searched for the keyword 'route' and found no matching span in the first flamegraph, yet it accounted for 13.3% of the second graph (highlighted samples in the second graph).

### Instruction-based flamegraph

This flamegraph is produced through a counter mechanism. With each instruction executed by the LuaJIT interpreter, the counter increments by one. Once reaching a specified threshold, it captures the stack trace of the currently executing code. This method is instrumental in identifying code paths burdened by excessive instructions.

![Instruction-based flamegraph before the cache key rework, dominated by the access phase under kong/init.lua:1256 and kong/init.lua:1291.](./image5-3.png)

_Before the cache key algorithm rework_

![Instruction-based flamegraph after the rework, with a search for route highlighting frames in the access phase. The search matches 10.3% of samples.](./image6-2.png)

_After the cache key algorithm rework_

We searched the keyword 'route,' yielding results akin to those from the time-based flamegraphs.

Having reaffirmed that the new cache key algorithm is indeed the reason behind the performance regression, yet finding no slow code upon a thorough review, we resolved to proceed with micro-benchmarking.

## Micro-benchmarking

We isolated the router code for direct invocation in our micro-benchmarks. The code, noted for its simplicity, is structured as follows:

```lua
for _i = 1, N do
  assert(router.match(request) is not false)
end
```

Surprisingly, our comparison revealed no noticeable performance difference between the old and new cache key algorithms.

## Going back to flamegraphs

It's puzzling — both timer-based and instruction-based flamegraphs indicate the router as a slow point, yet this isn't replicable in micro-benchmarking. Consequently, we went deeper into the flamegraphs to unearth more clues.

An important detail to note is that this regression persists even when testing a single route, resulting in a 100% cache hit rate. This piqued our interest in the [LRU cache's](https://github.com/openresty/lua-resty-lrucache) role, as depicted in the flamegraphs.

![Timer-based flamegraph after the rework, with a search for lru. The highlighted frames account for 2.6% of samples.](./image3-4.png)

_After the cache key algorithm rework (timer-based)_

![Instruction-based flamegraph after the rework, with a search for lru. The matches account for only 0.1% of samples.](./image1-6.png)

_After cache key algorithm rework (instruction-based)_

We searched for 'lru,' finding it accounted for 2.6% of CPU time but was associated with only 0.1% of instructions—specifically, LuaJIT bytecode. Typically, if a code path executes around 10% bytecode, it should consume approximately 10% of CPU time. While the number does not always match exactly due to different bytecodes having different costs, the discrepancy shouldn't be as vast.

Additionally, flamegraphs prior to the algorithm rework commit show no spans of 'lru,' despite a 100% cache hit rate, indicating it wasn't a significant performance factor before the change. However, after the cache key algorithm refactor it suddenly started showing up in the profiling result. The LRU cache code has not seen any change for a long time, what could have caused this seemingly mysterious change in its performance?

## JIT debugging

### What is LuaJIT doing behind the scenes?

When dealing with complex dynamic language runtimes like LuaJIT, performance characteristics of the runtime are often affected by subtle codepath changes that are easily missed by human eyes. This is especially true with LuaJIT which performs a “high risk, high reward” JIT compilation of the bytecode at runtime to achieve faster execution for hot codepaths. Being able to JIT a codepath often results in many times of performance improvement while failing to do so can often lead to noticeable performance loss.

LuaJIT operates as a trace-based JIT (Just-In-Time) compiler, mapping the execution flow of bytecodes in real time. It creates a 'trace', a data structure encompassing both the sequence of bytecodes and their runtime context, and then compiles this trace into machine code.

### Looking inside the LuaJIT

LuaJIT gives us some [interfaces](https://github.com/LuaJIT/LuaJIT/blob/d06beb0480c5d1eb53b3343e78063950275aa281/src/jit/dump.lua) for debugging the JIT compiler.

```lua
local dump = require("jit.dump")
dump.on(nil, "/path/to/jit.log")
```

After enabling the JIT log, we identified a suspicious trace abort within the hot execution path of the cache key algorithm.

```text
---- TRACE 1545 start fields.lua:258
0001  UGET     3   0      ; str_buf       (fields.lua:259)
0002  MOV      5   3       (fields.lua:259)
0003  TGETS    3   3   0  ; "reset"       (fields.lua:259)
0004  CALL     3   1   2       (fields.lua:259)
0000  . FUNCC               ; buffer.method.reset
0005  UGET     3   1      ; fields_visitor       (fields.lua:262)
0006  MOV      5   0       (fields.lua:262)
0007  MOV      6   1       (fields.lua:262)
0008  MOV      7   2       (fields.lua:262)
0009  FNEW     8   1      ; fields.lua:262       (fields.lua:295)
---- TRACE 1545 abort fields.lua:295 -- NYI: bytecode 51(FNEW)
```

To be more specific, here is the line of code that was causing the trace abort during the execution: [https://github.com/Kong/kong/blob/c9fd6c127a9576da09d9af4fa4ba1139b30b3509/kong/router/fields.lua#L295](https://github.com/Kong/kong/blob/c9fd6c127a9576da09d9af4fa4ba1139b30b3509/kong/router/fields.lua#L295)

```lua
  fields_visitor(fields, params, nil, function(field, value)
    ...
  end)
```

This segment of code, situated in the critical execution path, is responsible for appending routable fields to the router to facilitate subsequent matching. The issue arises from generating a new closure for each request (the FNEW bytecode), a process that leads to a trace abort since LuaJIT is currently unable to compile this operation yet.

### What is the trace abort?

A trace abort occurs when LuaJIT encounters a scenario it cannot, or chooses not to, compile, resulting in the decision to halt the trace and refrain from compiling that particular execution flow.

For example, LuaJIT can not JIT compile the standard function `error`. This makes sense, this function is used for raising a Lua error (which is similar to the concept exception in languages like C++/Java and should not be in the hot path). Implementing JIT compilation on it would result in little performance benefit.

Here is an example list that shows a few functions LuaJIT cannot or chooses not to compile:

> `debug.*` — Never compile
>
> `getfenv` — Only compile `getfenv(0)`
>
> `string.dump` — Never compile

### How does the trace abort affect performance?

LuaJIT bytecode flow tracing and JIT compilation incur more overhead in addition to the cost of interpreter execution, therefore, it is only triggered when a hot code path has been identified at runtime. In the event of a trace abort, the trace workflow will be terminated immediately until the next hotspot is found. Consequently, this may sometimes affect the opportunity to compile subsequent code segments and cause them to run in the slower interpreted mode as well.

## Fixing and result

Resolving this issue is straightforward: replacing the closure with a local function eliminates the need to generate it for every request.

```lua
local function foo() ... end
...
fields_visitor(fields, params, nil, foo)
```

We subsequently conducted another performance comparison involving three versions:

![Bar chart of requests per second: 118,247.9 for the previous release, 115,178.1 for the version with the fix, and 108,451.4 for the upcoming release candidate.](./image4-3.png)

_From left to right, the previous release, the version with the fix, and the upcoming release candidate (RC)._

Currently, we observe only a 2.6% regression in RPS, which falls within the margin of error of our performance measurement. Fortunately, enhancements in the router cache hit rate promise additional performance gains for our customers. The conclusive benchmark confirms the absence of significant regression in RPS.

## More findings

Since NYI has such a significant impact on performance, so we did more profiling after the release and found a few NYIs on the hot path, a quick benchmark produced another 7% in RPS improvements.

## What’s next?

The LuaJIT is highly complex, making it difficult to expect every engineer to understand its implementation details. Therefore, we plan to enhance the debuggability of LuaJIT by providing sketches of key performance indicators such as the occurrence of NYIs in the hot path and trace aborts. This will help us detect any code that is not compatible with JIT compilation. Subsequently, we aim to incorporate this monitoring into our internal CI/CD workflow, enabling us to identify and address these issues at an early stage. All of these work together to achieve one goal — to provide a robust and performance platform that our customers can rely on.

[_Discuss on Hacker News_](https://news.ycombinator.com/item?id=40083139)
