import type { MetadataRoute } from 'next/types';
import { upstream } from '@/app/api/lib/client';
import type { IArticle } from '@/shared/interfaces/articles';
import type { Project } from '@/shared/interfaces/projects';
import { parseApiDate } from '@/shared/seo/content';
import { SITE_URL } from '@/shared/seo/site';

// Render on demand so Cloudflare Worker runtime secrets (NEXT_PPHAT_API_KEY)
// are available and newly published posts/projects appear without a rebuild.
// Individual upstream fetches are cached for 1 hour via Next's fetch cache.
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 100;
const MAX_PAGES = 50;
const REVALIDATE_SECONDS = 3600;

interface PaginatedResponse<T> {
    data?: T[];
    pagination?: { totalPages?: number };
}

async function fetchAll<T>(path: string): Promise<T[]> {
    const sep = path.includes('?') ? '&' : '?';
    const items: T[] = [];

    for (let page = 1; page <= MAX_PAGES; page++) {
        try {
            const res = await upstream(`${path}${sep}limit=${PAGE_SIZE}&page=${page}`, {
                next: { revalidate: REVALIDATE_SECONDS },
            });
            if (!res.ok) break;
            const json = (await res.json()) as PaginatedResponse<T>;
            const data = Array.isArray(json?.data) ? json.data : [];
            items.push(...data);
            const totalPages = Number(json?.pagination?.totalPages) || 1;
            if (data.length === 0 || page >= totalPages) break;
        } catch {
            break;
        }
    }

    return items;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const now = new Date();

    const staticEntries: MetadataRoute.Sitemap = [
        { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'weekly', priority: 1.0 },
        { url: `${SITE_URL}/posts`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
        { url: `${SITE_URL}/projects`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
        { url: `${SITE_URL}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
        { url: `${SITE_URL}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    ];

    const [articles, projects] = await Promise.all([
        // Explicit filter: an admin-scoped key would otherwise list drafts/private.
        fetchAll<IArticle>('/v1/api/articles?status=public'),
        fetchAll<Project>('/v1/api/projects'),
    ]);

    const postEntries: MetadataRoute.Sitemap = articles
        .filter((a) => a.published && a.slug)
        .map((a) => ({
            url: `${SITE_URL}/posts/${encodeURIComponent(a.slug)}`,
            lastModified: parseApiDate(a.updatedAt || a.createdAt) ?? now,
            changeFrequency: 'monthly',
            priority: 0.7,
        }));

    const projectEntries: MetadataRoute.Sitemap = projects
        .filter((p) => p.published && p.slug)
        .map((p) => ({
            url: `${SITE_URL}/projects/${encodeURIComponent(p.slug)}`,
            lastModified: parseApiDate(p.updatedAt || p.createdAt) ?? now,
            changeFrequency: 'monthly',
            priority: 0.6,
        }));

    return [...staticEntries, ...postEntries, ...projectEntries];
}
