// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

/**
 * Shared Starlight sidebar definition imported by astro.config.mjs.
 * Docs pages and Blog pages are filtered into separate sidebars by
 * src/components/starlight/Sidebar.astro, with Help (FAQ) shown in both.
 */
export const starlightSidebar = [
  { label: 'All docs', link: '/docs/' },
  {
    label: 'Galaxy A12 (a12s)',
    items: [
      { label: 'Before you flash', link: '/docs/a12s/before-you-flash/' },
      { label: 'Unlock the bootloader', link: '/docs/a12s/unlock-bootloader/' },
      { label: 'Install LineageOS / Evolution X', link: '/docs/a12s/install-lineageos/' },
      { label: 'Flash a custom kernel', link: '/docs/a12s/flash-kernel/' },
      { label: 'Root and GSI (Magisk + TWRP)', link: '/docs/a12s/root-and-gsi/' },
      { label: 'Updating', link: '/docs/a12s/updating/' },
    ],
  },
  {
    label: 'Galaxy M12 (m12s)',
    items: [
      { label: 'Install ROMs (m12s)', link: '/docs/m12s/install-lineageos/' },
      { label: 'Flash a custom kernel', link: '/docs/m12s/flash-kernel/' },
    ],
  },
  {
    label: 'Galaxy A13 (a13)',
    items: [
      { label: 'Install ROMs (a13)', link: '/docs/a13/install-lineageos/' },
      { label: 'Flash a custom kernel', link: '/docs/a13/flash-kernel/' },
    ],
  },
  {
    label: 'Lenovo K8 Plus (marino)',
    items: [
      { label: 'Root and TWRP', link: '/docs/marino/root-and-twrp/' },
      { label: 'Install a GSI ROM', link: '/docs/marino/install-gsi/' },
      { label: 'Troubleshooting and FAQ', link: '/docs/marino/troubleshooting/' },
    ],
  },
  {
    label: 'Blog',
    items: [
      { label: 'All posts', link: '/blog/' },
      { label: 'Image board', link: '/blog/board/' },
      { autogenerate: { directory: 'blog' } },
    ],
  },
  {
    label: 'Help',
    items: [{ label: 'FAQ', link: '/faq/' }],
  },
];
