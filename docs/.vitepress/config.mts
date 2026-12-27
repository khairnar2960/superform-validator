import { defineConfig } from 'vitepress';

export default defineConfig({
    base: '/superform-validator/',
    title: 'SuperForm Validator',
    description:
        'Zero-dependency, 100% type-safe validation for HTML Forms, Express.js, and React.',
    cleanUrls: true,
    ignoreDeadLinks: [/\.\.\/examples\//],
    themeConfig: {
        search: {
            provider: 'local',
        },
        nav: [
            { text: 'API Reference', link: '/api-reference' },
            { text: 'Fluent v', link: '/fluent' },
            { text: 'Express', link: '/express' },
            { text: 'React', link: '/react' },
            { text: 'Rules (177+)', link: '/rules-and-processors' },
            { text: 'v3 Migration', link: '/migration-v3' },
        ],
        sidebar: [
            {
                text: 'Getting Started',
                items: [
                    { text: 'Overview', link: '/' },
                    { text: 'API Reference', link: '/api-reference' },
                    { text: 'Migrating from v2 to v3', link: '/migration-v3' },
                ],
            },
            {
                text: 'Schemas & Rules',
                items: [
                    { text: 'Fluent v & Standard Schema', link: '/fluent' },
                    { text: 'Rules & Processors (177+)', link: '/rules-and-processors' },
                    { text: 'Custom Rules & Registry', link: '/custom-rules' },
                    { text: 'Error Formatter', link: '/error-formatter' },
                ],
            },
            {
                text: 'Integrations',
                items: [
                    { text: 'Express.js Middleware', link: '/express' },
                    { text: 'React Hooks', link: '/react' },
                    { text: 'React Examples', link: '/react-examples' },
                    { text: 'HTML Form (DOM / UMD)', link: '/html-form' },
                ],
            },
        ],
        socialLinks: [
            { icon: 'github', link: 'https://github.com/khairnar2960/superform-validator' },
        ],
    },
});
