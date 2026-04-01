export interface TutorialStep {
  order: number
  title: string
  content: string
  tips: string[]
}

export interface TutorialSection {
  id: string
  title: string
  icon: string
  summary: string
  steps: TutorialStep[]
}

export interface Tutorial {
  version: string
  title: string
  description: string
  sections: TutorialSection[]
}
