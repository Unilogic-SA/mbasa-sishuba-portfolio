type Project = {
  name: string
  description: string
  link: string
  video: string
  id: string
}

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

// Central content for the home page. Update these values when editing selected
// work, experience, notes, and contact links.
export const PROJECTS: Project[] = [
  {
    name: 'High-Volume Automotive Content Adaptation',
    description:
      'Ongoing project management for high-volume content adaptation across automotive campaigns, publications, markets and stakeholder groups.',
    link: '/projects/high-volume-automotive-content-adaptation',
    video:
      'https://res.cloudinary.com/read-cv/video/upload/t_v_b/v1/1/profileItems/W2azTw5BVbMXfj7F53G92hMVIn32/newProfileItem/d898be8a-7037-4c71-af0c-8997239b050d.mp4?_a=DATAdtAAZAA0',
    id: 'project1',
  },
  {
    name: 'HTML5 Campaign Production',
    description:
      'Technical project management for an HTML5 animated banner campaign, covering quoting, briefing, design coordination, ad server requirements and stakeholder alignment.',
    link: '/projects/html5-campaign-production',
    video:
      'https://res.cloudinary.com/read-cv/video/upload/t_v_b/v1/1/profileItems/W2azTw5BVbMXfj7F53G92hMVIn32/XSfIvT7BUWbPRXhrbLed/ee6871c9-8400-49d2-8be9-e32675eabf7e.mp4?_a=DATAdtAAZAA0',
    id: 'project2',
  },
]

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
