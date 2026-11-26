export const SITE = {
  name: 'Kong Engineering',
  description:
    'Posts by the engineers who build Kong: how the systems work, what broke, what we measured and what we changed.',
  url: 'https://engineering.konghq.com',
  locale: 'en',

  // Prototype builds show a banner and tell search engines not to index the site.
  // Set PUBLIC_PROTOTYPE=false for the launch build.
  prototype: import.meta.env.PUBLIC_PROTOTYPE !== 'false',

  // Base URL for "Suggest an edit" links, for example
  // 'https://github.com/Kong/engineering-blog/edit/main/'. Leave null to hide them.
  editBaseUrl: null as string | null,

  links: {
    kong: 'https://konghq.com',
    github: 'https://github.com/Kong',
    docs: 'https://developer.konghq.com',
  },
};
