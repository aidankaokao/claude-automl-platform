import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from 'sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AppShell } from '@/components/layout/AppShell'
import { DashboardPage } from '@/pages/DashboardPage'
import { DatasetsPage } from '@/pages/DatasetsPage'
import { DatasetDetailPage } from '@/pages/DatasetDetailPage'
import { FeaturesPage } from '@/pages/FeaturesPage'
import { FeaturePipelineBuilderPage } from '@/pages/FeaturePipelineBuilderPage'
import { ModelsPage } from '@/pages/ModelsPage'
import { TrainingPage } from '@/pages/TrainingPage'
import { TrainingRunDetailPage } from '@/pages/TrainingRunDetailPage'
import { ExportPage } from '@/pages/ExportPage'
import { TutorialPage } from '@/pages/TutorialPage'
import { BatchResultPage } from '@/pages/BatchResultPage'
import { SettingsPage } from '@/pages/SettingsPage'

export default function App() {
  return (
    <BrowserRouter>
      <TooltipProvider delayDuration={300}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/datasets" element={<DatasetsPage />} />
            <Route path="/datasets/:id" element={<DatasetDetailPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/features/:id" element={<FeaturePipelineBuilderPage />} />
            <Route path="/models" element={<ModelsPage />} />
            <Route path="/training" element={<TrainingPage />} />
            <Route path="/training/batch/:batchId" element={<BatchResultPage />} />
            <Route path="/training/:id" element={<TrainingRunDetailPage />} />
            <Route path="/export" element={<ExportPage />} />
            <Route path="/tutorial" element={<TutorialPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Routes>
        <Toaster richColors position="bottom-right" />
      </TooltipProvider>
    </BrowserRouter>
  )
}
