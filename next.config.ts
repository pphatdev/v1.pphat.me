import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import { securityHeaders } from "./security-headers.mjs";

const isDev = process.env.NODE_ENV !== 'production';

const nextConfig: NextConfig = {
    allowedDevOrigins: ['127.0.0.1', '172.26.17.136'],
    poweredByHeader: false,
    async headers() {
        return [
            {
                source: '/:path*',
                headers: securityHeaders({ dev: isDev }),
            },
        ];
    },
    async redirects() {
        const httpsRedirects = isDev
            ? []
            : [
                  {
                      // Enforce HTTPS with a 301 redirect when behind a proxy/CDN
                      // (Cloudflare and most proxies set x-forwarded-proto: http).
                      source: '/:path*',
                      has: [
                          {
                              type: 'header' as const,
                              key: 'x-forwarded-proto',
                              value: 'http',
                          },
                          {
                              type: 'host' as const,
                              value: '(?!localhost$|127\\.0\\.0\\.1$).+',
                          },
                      ],
                      destination: 'https://:host/:path*',
                      statusCode: 301,
                  },
                  {
                      // Fallback for Cloudflare requests carrying CF-Visitor without x-forwarded-proto.
                      source: '/:path*',
                      has: [
                          {
                              type: 'header' as const,
                              key: 'cf-visitor',
                              value: '.*"scheme"\\s*:\\s*"http".*',
                          },
                          {
                              type: 'host' as const,
                              value: '(?!localhost$|127\\.0\\.0\\.1$).+',
                          },
                      ],
                      destination: 'https://:host/:path*',
                      statusCode: 301,
                  },
              ];

        return [
            ...httpsRedirects,
            {
                // The API and older links call posts "articles"; posts live at /posts.
                // (/login is the blog's own reader sign-in, so it is no longer redirected.)
                source: '/articles/:path*',
                destination: '/posts/:path*',
                permanent: true,
            },
            {
                source: '/articles',
                destination: '/posts',
                permanent: true,
            },
            {
                // Feeds live at /blogs/{rss,atom}.xml and /projects/{rss,atom}.xml.
                // /feed.xml was the original blog feed; keep old subscribers working.
                source: '/:feed(feed|rss).xml',
                destination: '/blogs/rss.xml',
                permanent: true,
            },
            {
                source: '/atom.xml',
                destination: '/blogs/atom.xml',
                permanent: true,
            },
            {
                source: '/admin',
                destination: 'https://admin.pphat.me',
                permanent: true,
            },
        ];
    },
    images: {
        localPatterns: [
            {
                pathname: '/**',
                search: '',
            },
        ],
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'github.com',
            },
            {
                protocol: 'https',
                hostname: 'avatars.githubusercontent.com',
            },
            {
                // Post/project images hosted in the pphatdev/assets repo.
                protocol: 'https',
                hostname: 'raw.githubusercontent.com',
                pathname: '/pphatdev/**',
            },
            {
                protocol: 'https',
                hostname: 'pphat.me',
            },
            {
                // PeerPush listing badge rendered in the footer.
                protocol: 'https',
                hostname: 'peerpush.com',
                pathname: '/p/**',
            },
            {
                // WebsiteLaunches listing badge rendered in the footer.
                protocol: 'https',
                hostname: 'websitelaunches.com',
                pathname: '/badge/**',
            },
        ],
    },
};


export default nextConfig;

// Gives `next dev` the Cloudflare bindings and .dev.vars. Only in dev: it
// starts a local Workers runtime (miniflare), which added ~15-20 s to every
// `next build` / `next start` and could fail CI builds with SQLITE_BUSY.
if (process.env.NODE_ENV === 'development') {
    initOpenNextCloudflareForDev();
}
