---
title: "How Kong Built an Agentic Engineering Platform"
description: "KSAI runs sandboxed AI code-review agents in GitHub Actions for 22 Kong teams. A static triage step cut median review cost by 37%, and a benchmark of F1 against cost moved the default reviewer from Opus to GLM 5.3."
editorNote: "Moved from konghq.com/blog. On the move we removed a product pitch for Kong AI Gateway, several sentences that restated the text around them, and a closing FAQ that repeated the post. The technical content is unchanged."
date: 2026-10-16
authors: [marcin-skalski]
tags: [ai, ci, security]
origin:
  url: https://konghq.com/blog/engineering/agentic-engineering-platform
---
KSAI stands for Kong Skills for Agentic Intelligence. It brings AI-assisted code review and implementation into GitHub, where our engineering work is actually done. The AI agents run in CI, so closing a laptop doesn't stop the work.

We built KSAI to offer reusable agentic tooling across engineering. Previously everyone was building something for their own, using their skills/prompts and tricks. We wanted all this knowledge that we gathered during the exploration of the agentic solutions packaged into a platform that gives best practices to everyone. We also wanted to dogfood our Kong AI Gateway, which gives us proper observability governance and cost tracking, which we were lacking at that time.

Another deciding factor for us was the possibility to hide LLM providers behind a single abstraction that allows us to easily switch between LLMs and gives us more models to choose from and different providers to pick from.

In this article we will be focusing on the agentic reviewer we built and use daily now. As it was already widely adopted in engineering.

## Architecture overview: AI agents in CI/CD pipelines

KSAI began as a plugin marketplace for reusable agent skills. But it quickly evolved into a platform on which engineers can build agentic workflows.

Out of simplicity we decided to build KSAI around GH actions as a runtime engine. We didn't need any extra infrastructure we would need to worry about. Our architecture provides several benefits: 

- Each repository adds one workflow file. 
- KSAI Control Plane (CP) is responsible for triggering actions. 
- We maintain the execution code in the shared workflows, and teams choose when to adopt a new version. 
- Workload identities are provided by GitHub, so our code never actually leaves GitHub.

Thanks to KSAI CP, we can have granular control over what model we choose for the work; we can do AB testing on models and prompts. We can have more control over concurrency than simply using GitHub Actions.

![Architecture diagram: a GitHub webhook sends a pull request to the KSAI Control Plane, which talks to OpenCode running in a GitHub Action. OpenCode sends its model traffic through Kong AI Gateway to the LLM provider.](./cd-pipelines.png)

The runtime and the model are separate choices. KSAI started by running Claude Code and Anthropic models, as we were widely using them in engineering. It was serving its purpose, but we quickly realised that we need to keep this vendor neutral if we want to easily incorporate the OSS models into the mix. 

Before we fully switched to OpenCode, we wanted to gather some data from actual runs. We have set up an A/B testing scenario, where 10% of the runs run both Claude and OpenCode reviews at the same time. Both engines run the same model and effort. We didn't see much of a difference in the cost of Opus runs, but surprisingly Sonnet runs were 40% cheaper on OpenCode.

The agent's tools inspect the repository. Kong AI Gateway handles its model traffic, including routing and usage attribution, and enforces budgets. We handle provider compatibility there, so individual repositories don't have to.

### How to sandbox AI agents in GitHub Actions

When building KSAI, we knew that we cannot let agents do what they want, and we need to keep them in check. We took a few countermeasures to prevent agents from roaming freely.

KSAI runs OpenCode in GitHub Actions inside a `bubblewrap` sandbox. The root filesystem is mounted read-only, `/tmp` is an isolated `tmpfs`, and user and process namespaces are separated. The repository workspace is writable where implementation requires it, but KSAI’s trusted checkout under `_ksai` is remounted read-only. OpenCode itself adds a second control layer. Its permission map denies tools, shell commands, and external-directory access by default, then enables only those required for the current phase. 

Secrets are constrained independently of filesystem access. GitHub tokens, OIDC variables, and runner credentials are removed from the agent’s environment. The model-access token is brokered outside the sandbox and exposed through a read-only file. Trusted scripts and runtime configuration are also mounted read-only; only OpenCode’s own cache and state directories remain writable.

Authorisation and approval remain separate boundaries. KSAI checks whether the requester may start a paid or writing run, and its approval action prevents the pull-request author, commit authors, and recognised co-authors from approving their own changes.

### How the AI code review agent works

At the beginning KSAI was built on top of skills we already had. So it was natural to just create subagents for specific reviews. The first version of KSAI looked like this:

![The first version: code review changes go to an orchestrator, which fans out to Go, Default and Vue reviewer subagents. Their output goes to a findings auditor, which produces the review findings.](./how-ai-code-review-agents-work.png)

The orchestrator had access to all subagents and was supposed to decide which subagent it needed to do a quality review on. The biggest issue with this approach was that each subagent was exploring the codebase and changes on its own. In effect we were burning tokens multiple times for the same thing.

### Introducing triage

While analysing the cost and performance of our current setup, we quickly realised that this is not the best solution. We moved the main decisions from the LLM orchestrator to a static step that triages review requests. It decides what skill the agent will need, what model and effort it should use and if review is even worth starting. Thanks to this, we were able to flatten our structure and gain more control over the review process. The new flow with triage step looks like this:

![The flow with triage: code review changes go to a triage step, which picks the review prompt, model and effort for a single review agent. An auditor checks the agent's output and produces the review findings.](./triaging.png)

### Reducing review cost with triage

When we started, we ran every review using the Opus model with high effort. It gave us great results quality-wise but was super expensive. Thanks to the addition of the triage step, we were able to choose the model and effort based on the complexity of a task. For simpler and smaller reviews we were able to use the Sonnet model, which helped us reduce the cost of reviews.

Triage was our first win on review cost and speed. In our early measurements, median review cost fell from $3.93 to $2.47, so about 37% of overall spend.

## Reducing AI code review costs with open source models

The cost of running KSAI is a major concern for us, and LLM tokens can quickly pile up into a significant bill. The problem is that it is hard to optimize cost without switching models. Our triage strategy already proved itself, but we started looking at OSS models.

We started by creating our internal benchmarks to measure how models perform and how much they cost. We created a synthetic repo with proper history and opened 4 PRs on which we were comparing models. On each model we compute `blocking recall` (how many blocking defects the model found) and `precision` (how many findings are accepted by the judge), which allows us to compute F1 which balances missed defects against noisy findings.

From these we compute a model score that takes into account the cost of a run. 

`model score = 100 × (F1 − review cost / V)`

Here, `V` is the dollar value assigned to moving from F1 0 to F1 1. We show cost-first (V=$1), balanced (V=$5), and quality-first (V=$20) views.

Here are the results of our first benchmarks:

![Benchmark table for ten models in the balanced view (V = $5). Opus 5 has the highest F1, 72.5%, at $0.72 per review. GLM 5.3 has the highest model score, 63.1, with 69% blocking recall and an F1 of 66.4% at $0.17 per review. GLM 5.3 Flash reaches an F1 of 51.1% for under a cent per review.](./benchmarks.png)

As you can see, Opus was still a winning model, but its price per review is 7x higher than GLM 5.3 and 80x higher than GLM 5.3 flash. When we plot F1 over cost we can quickly see the differences:

![Scatter plot of F1 against cost in US dollars. Opus 5 sits alone at the top right, at about 72% for $0.72. GLM 5.3 reaches about 66% for $0.17, and DeepSeek V4.1 Flash and GLM 5.3 Flash reach about 63% and 51% for a cent or two.](./differences.png)

For now we picked GLM 5.3 and GLM 5.3 Flash as our default reviewer, which reduced our cost of reviews significantly while keeping similar quality:

![Line chart of the mean cost per review, week by week, over 2,365 reviews from July 13, with triage skips excluded. The cost climbs from about $2.70 to a peak near $4.40 in mid-August, then falls to about $0.20 by mid-September.](./image4-3.png)

## Rolling out AI code review across teams

By September 17, 22 teams were enrolled, covering 135 distinct repositories. KSAI already reviewed 7.8M lines of code and found more than 4k findings. 

To streamline adoption of KSAI, we have built full self-service for it. Engineers can easily request access for their repositories, and KSAI will create onboarding PRs for them.

Since KSAI changes rapidly, we needed a simple way of migrating people to new versions. For easy updates that are just version bumps, we just use Renovate to open PRs against consumer repos. For structural changes we build an internal mechanism that helps us to keep the whole fleet up to date. 

Our KSAI app has access to all enrolled repositories in GitHub. Thanks to this, we can monitor versions of KSAI used by consumers. KSAI CP understands action versioning and API changes made in different versions of it. Thanks to this we can create automated PRs to consumer repositories with updates to the new version.

![The Fleet page of the KSAI control plane: 353 repositories on ksai/v3.96.1 and ksai/v4.44.1, grouped by the change each one needs, with a button to refresh the whole fleet.](./fleet.png)

## Using KSAI to build KSAI

We know that dogfooding is super important, so we wanted to start using KSAI to build KSAI as soon as possible. We started using KSAI as a default reviewer in KSAI project and in all team projects as soon as possible. To immediately catch bugs and see if we like the actual UX of it.

KSAI's bot authored 901 of the 1,573 commits in our September 17 repository snapshot, so more than a half. We use it to help build the system it runs in. It also now reviews all PRs. That's the handoff we want to trust at the end of the day: leave an agent a task, close the laptop, and come back to work where we can inspect or make a decision.
