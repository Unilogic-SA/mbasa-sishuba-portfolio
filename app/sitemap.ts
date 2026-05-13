import type { MetadataRoute } from 'next'
import { WEBSITE_URL } from '@/lib/constants'
import { BLOG_POSTS } from './data'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: WEBSITE_URL,
      lastModified: new Date(),
    },
    ...BLOG_POSTS.map((post) => ({
      url: new URL(post.link, WEBSITE_URL).toString(),
      lastModified: new Date(),
    })),
  ]
}
