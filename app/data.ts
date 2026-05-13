type WorkExperience = {
  company: string
  title: string
  start: string
  end: string
  link?: string
  id: string
}

type BlogPost = {
  title: string
  description: string
  link: string
  uid: string
}

type SocialLink = {
  label: string
  link: string
}

// Central content for the home page. Update these values when editing
// experience, notes, and contact links.
export const WORK_EXPERIENCE: WorkExperience[] = [
  {
    company: 'Plan.Net CreativeNest South Africa',
    title: 'Project Manager',
    start: 'Mar 2026',
    end: 'Present',
    link: 'https://www.house-of-communication.com/de/en.html',
    id: 'work1',
  },
  {
    company: 'MakeReign',
    title: 'Intermediate Project Manager',
    start: 'Feb 2026',
    end: 'Mar 2026',
    link: 'https://www.makereign.com/',
    id: 'work2',
  },
  {
    company: 'MakeReign',
    title: 'Junior Project Manager',
    start: 'Aug 2024',
    end: 'Jan 2026',
    link: 'https://www.makereign.com/',
    id: 'work3',
  },
  {
    company: 'MakeReign',
    title: 'Graduate Programme | Project Manager',
    start: 'Jan 2024',
    end: 'Jul 2024',
    link: 'https://www.makereign.com/',
    id: 'work4',
  },
  {
    company: 'Franc',
    title: 'Customer Success Intern',
    start: 'Aug 2023',
    end: 'Jan 2024',
    id: 'work5',
  },
]

export const BLOG_POSTS: BlogPost[] = [
  {
    title: 'First note coming soon',
    description:
      'Short notes on project management, delivery, operations and the way I think about work.',
    link: '/blog/first-note-coming-soon',
    uid: 'note-1',
  },
]

export const EMAIL = 'mbasasishuba2@gmail.com'

export const SOCIAL_LINKS: SocialLink[] = [
  {
    label: 'Email',
    link: `mailto:${EMAIL}`,
  },
  {
    label: 'LinkedIn',
    link: 'https://www.linkedin.com/in/mbasasishuba/',
  },
]
