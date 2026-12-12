// @ts-check
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { starlightSidebar } from './src/config/sidebar.mjs';
import { rehypeTableWrap } from './src/lib/rehype-table-wrap.mjs';

// The Pages workflow passes these from actions/configure-pages, so a custom
// domain later on only needs to be set in the repo settings.
const site = process.env.SITE_URL || 'https://varifocal.github.io';
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  // Lossless whitespace removal. The default JSX-style rules drop the spaces
  // between inline elements that sit on separate lines.
  compressHTML: true,
  markdown: {
    rehypePlugins: [rehypeTableWrap],
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  integrations: [
    starlight({
      title: 'Varifocal',
      description: 'Install guides, FAQ and changelog for Varifocal builds.',
      disable404Route: true,
      favicon: '/favicon.svg',
      customCss: ['./src/styles/global.css', './src/styles/starlight.css'],
      editLink: {
        baseUrl: 'https://github.com/varifocal/varifocal.github.io/edit/main/',
      },
      components: {
        EditLink: './src/components/starlight/EditLink.astro',
        Footer: './src/components/starlight/Footer.astro',
        Head: './src/components/starlight/Head.astro',
        Header: './src/components/starlight/Header.astro',
        PageFrame: './src/components/starlight/PageFrame.astro',
        PageTitle: './src/components/starlight/PageTitle.astro',
        Pagination: './src/components/starlight/Pagination.astro',
        Sidebar: './src/components/starlight/Sidebar.astro',
        ThemeProvider: './src/components/starlight/Empty.astro',
        ThemeSelect: './src/components/starlight/Empty.astro',
      },
      expressiveCode: {
        themes: ['github-dark-default', 'github-light-default'],
        themeCssSelector: (theme) => `[data-theme='${theme.type}']`,
        useStarlightDarkModeSwitch: false,
        useStarlightUiThemeColors: false,
        styleOverrides: {
          borderRadius: '16px',
          borderColor: 'var(--md-sys-color-outline-variant)',
          codeBackground: 'var(--md-sys-color-surface-container-lowest)',
          codeFontFamily: 'var(--font-mono)',
          uiFontFamily: 'var(--font-sans)',
          frames: {
            shadowColor: 'transparent',
            editorTabBarBackground: 'var(--md-sys-color-surface-container)',
            editorActiveTabBackground: 'var(--md-sys-color-surface-container-lowest)',
            editorActiveTabIndicatorTopColor: 'var(--md-sys-color-primary)',
            terminalTitlebarBackground: 'var(--md-sys-color-surface-container)',
            terminalTitlebarBorderBottomColor: 'transparent',
            terminalBackground: 'var(--md-sys-color-surface-container-lowest)',
            inlineButtonBackground: 'var(--md-sys-color-secondary-container)',
            inlineButtonForeground: 'var(--md-sys-color-on-secondary-container)',
            inlineButtonBorder: 'transparent',
          },
        },
      },
      sidebar: starlightSidebar,
    }),
  ],
});
