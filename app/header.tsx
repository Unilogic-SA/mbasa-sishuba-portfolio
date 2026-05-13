'use client'
import { TextEffect } from '@/components/ui/text-effect'
import Image from 'next/image'
import Link from 'next/link'

export function Header() {
  return (
    <header className="mb-8 flex items-center justify-between gap-6">
      <div>
        <Link href="/" className="font-medium text-black dark:text-white">
          Mbasa Sishuba
        </Link>
        <TextEffect
          as="p"
          preset="fade"
          per="char"
          className="text-zinc-600 dark:text-zinc-500"
          delay={0.5}
        >
          Digital Project Manager
        </TextEffect>
      </div>
      <div className="relative size-24 shrink-0 overflow-hidden rounded-3xl bg-zinc-100 ring-1 shadow-sm ring-zinc-200/80 sm:size-28 dark:bg-zinc-900 dark:ring-zinc-800">
        <Image
          src="/mbasa-profile.jpeg"
          alt="Mbasa Sishuba"
          fill
          priority
          sizes="(min-width: 640px) 112px, 96px"
          className="object-cover"
        />
      </div>
    </header>
  )
}
