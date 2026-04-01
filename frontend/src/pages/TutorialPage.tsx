import { useEffect, useState, type ElementType } from 'react'
import {
  BookOpen,
  LayoutDashboard,
  Database,
  Wrench,
  BrainCircuit,
  FlaskConical,
  Package,
  Lightbulb,
  ChevronRight,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { tutorialApi } from '@/api/tutorial'
import type { Tutorial, TutorialSection, TutorialStep } from '@/types/tutorial'
import { cn } from '@/lib/utils'

const SECTION_ICONS: Record<string, ElementType> = {
  'layout-dashboard': LayoutDashboard,
  'database': Database,
  'wrench': Wrench,
  'brain-circuit': BrainCircuit,
  'flask-conical': FlaskConical,
  'package': Package,
  'lightbulb': Lightbulb,
}

function StepCard({ step }: { step: TutorialStep }) {
  const lines = step.content.split('\n')

  return (
    <div className="relative pl-10">
      {/* Step number circle */}
      <div className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold shrink-0">
        {step.order}
      </div>

      <div className="pb-8">
        <h3 className="text-base font-semibold text-foreground mb-3 leading-snug">
          {step.title}
        </h3>

        {/* Content with simple markdown-like rendering */}
        <div className="text-sm text-muted-foreground space-y-1.5 leading-relaxed">
          {lines.map((line, i) => {
            if (line.trim() === '') return <div key={i} className="h-1" />

            // Bold text: **text**
            const parts = line.split(/(\*\*[^*]+\*\*)/g)
            const rendered = parts.map((part, j) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return (
                  <strong key={j} className="font-semibold text-foreground">
                    {part.slice(2, -2)}
                  </strong>
                )
              }
              // Inline code: `code`
              const codeParts = part.split(/(`[^`]+`)/g)
              return (
                <span key={j}>
                  {codeParts.map((cp, k) =>
                    cp.startsWith('`') && cp.endsWith('`') ? (
                      <code
                        key={k}
                        className="rounded bg-muted px-1 py-0.5 font-mono text-xs text-foreground"
                      >
                        {cp.slice(1, -1)}
                      </code>
                    ) : (
                      cp
                    )
                  )}
                </span>
              )
            })

            // Numbered list item: starts with digit + .
            if (/^\d+\./.test(line.trim())) {
              return (
                <div key={i} className="flex gap-2">
                  <span className="shrink-0 text-primary font-medium">
                    {line.trim().match(/^\d+\./)?.[0]}
                  </span>
                  <span>{rendered.map((r, j) => <span key={j}>{
                    // strip the "N. " prefix from rendered content
                    j === 0
                      ? (typeof r === 'string'
                          ? r.replace(/^\d+\.\s*/, '')
                          : r)
                      : r
                  }</span>)}</span>
                </div>
              )
            }

            // Bullet item: starts with -
            if (line.trim().startsWith('- ')) {
              return (
                <div key={i} className="flex gap-2">
                  <span className="shrink-0 mt-1.5 h-1.5 w-1.5 rounded-full bg-primary/60" />
                  <span>{rendered}</span>
                </div>
              )
            }

            // Code block line (indented with 4 spaces or starts with ```)
            if (line.startsWith('```')) return null

            return <p key={i}>{rendered}</p>
          })}
        </div>

        {/* Tips */}
        {step.tips.length > 0 && (
          <div className="mt-4 space-y-2">
            {step.tips.map((tip, i) => (
              <div
                key={i}
                className="flex gap-2.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/30"
              >
                <Lightbulb className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
                <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">{tip}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function SectionContent({ section }: { section: TutorialSection }) {
  const Icon = SECTION_ICONS[section.icon] ?? BookOpen

  return (
    <div>
      <div className="flex items-center gap-3 mb-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">{section.title}</h2>
        </div>
      </div>
      <p className="text-sm text-muted-foreground mb-8 ml-12">{section.summary}</p>

      {/* Vertical timeline */}
      <div className="relative">
        {/* Timeline line */}
        <div className="absolute left-3 top-3 bottom-0 w-px bg-border" />

        <div className="space-y-0">
          {section.steps.map(step => (
            <StepCard key={step.order} step={step} />
          ))}
        </div>
      </div>
    </div>
  )
}

function SidebarNav({
  sections,
  activeId,
  onSelect,
}: {
  sections: TutorialSection[]
  activeId: string
  onSelect: (id: string) => void
}) {
  return (
    <nav className="space-y-0.5">
      {sections.map(section => {
        const Icon = SECTION_ICONS[section.icon] ?? BookOpen
        const isActive = section.id === activeId
        return (
          <button
            key={section.id}
            onClick={() => onSelect(section.id)}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-left transition-colors',
              isActive
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{section.title}</span>
            {isActive && <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0" />}
          </button>
        )
      })}
    </nav>
  )
}

function TutorialSkeleton() {
  return (
    <div className="flex gap-6 h-full">
      <div className="w-52 shrink-0 space-y-2">
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full rounded-md" />
        ))}
      </div>
      <div className="flex-1 space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  )
}

export function TutorialPage() {
  const [tutorial, setTutorial] = useState<Tutorial | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeSection, setActiveSection] = useState<string>('')

  useEffect(() => {
    tutorialApi
      .getTutorial()
      .then(data => {
        setTutorial(data)
        if (data.sections.length > 0) setActiveSection(data.sections[0].id)
      })
      .finally(() => setLoading(false))
  }, [])

  const currentSection = tutorial?.sections.find(s => s.id === activeSection) ?? null
  const totalSteps = tutorial?.sections.reduce((acc, s) => acc + s.steps.length, 0) ?? 0

  return (
    <div className="flex flex-col h-full">
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
            <BookOpen className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">使用教學</h1>
            {tutorial && (
              <p className="text-sm text-muted-foreground">{tutorial.description}</p>
            )}
          </div>
        </div>
        {tutorial && (
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{tutorial.sections.length} 個章節</Badge>
            <Badge variant="secondary">{totalSteps} 個步驟</Badge>
          </div>
        )}
      </div>

      {loading ? (
        <TutorialSkeleton />
      ) : !tutorial ? (
        <Card>
          <CardContent className="flex items-center justify-center h-48 text-muted-foreground">
            無法載入教學內容
          </CardContent>
        </Card>
      ) : (
        <div className="flex gap-6 min-h-0 flex-1">
          {/* Left nav */}
          <Card className="w-52 shrink-0 h-fit sticky top-0">
            <CardHeader className="pb-2 pt-4 px-3">
              <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                章節目錄
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-4">
              <SidebarNav
                sections={tutorial.sections}
                activeId={activeSection}
                onSelect={setActiveSection}
              />
            </CardContent>
          </Card>

          {/* Content */}
          <div className="flex-1 min-w-0">
            {currentSection ? (
              <Card>
                <CardContent className="pt-6 pb-8 px-8">
                  <SectionContent section={currentSection} />
                </CardContent>
              </Card>
            ) : null}

            {/* Prev / Next navigation */}
            {tutorial.sections.length > 1 && (
              <div className="flex justify-between mt-4">
                {(() => {
                  const idx = tutorial.sections.findIndex(s => s.id === activeSection)
                  const prev = idx > 0 ? tutorial.sections[idx - 1] : null
                  const next = idx < tutorial.sections.length - 1 ? tutorial.sections[idx + 1] : null
                  const PrevIcon = prev ? (SECTION_ICONS[prev.icon] ?? BookOpen) : null
                  const NextIcon = next ? (SECTION_ICONS[next.icon] ?? BookOpen) : null
                  return (
                    <>
                      <div>
                        {prev && PrevIcon && (
                          <button
                            onClick={() => setActiveSection(prev.id)}
                            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <ChevronRight className="h-4 w-4 rotate-180" />
                            <PrevIcon className="h-4 w-4" />
                            {prev.title}
                          </button>
                        )}
                      </div>
                      <div>
                        {next && NextIcon && (
                          <button
                            onClick={() => setActiveSection(next.id)}
                            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {next.title}
                            <NextIcon className="h-4 w-4" />
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </>
                  )
                })()}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
