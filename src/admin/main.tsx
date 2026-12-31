import { Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { applyTheme } from '../shared/theme'
import { SkeletonCard } from '../shared/ui'
import { Portal } from './Portal'
import './portal.css'

applyTheme('light')
createRoot(document.getElementById('root')!).render(<Suspense fallback={<SkeletonCard/>}><Portal/></Suspense>)
