import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
import CoachLayout from './pages/coach/CoachLayout'
import Students from './pages/coach/Students'
import StudentDetail from './pages/coach/StudentDetail'
import Exercises from './pages/coach/Exercises'
import Plans from './pages/coach/Plans'
import PlanEditor from './pages/coach/PlanEditor'
import Templates from './pages/coach/Templates'
import TemplateEditor from './pages/coach/TemplateEditor'
import ImportTemplates from './pages/coach/ImportTemplates'
import Messages from './pages/coach/Messages'
import Challenges from './pages/coach/Challenges'
import ChallengeEditor from './pages/coach/ChallengeEditor'
import StudentLayout from './pages/student/StudentLayout'
import Home from './pages/student/Home'
import MyPlans from './pages/student/MyPlans'
import MyPlanGroup from './pages/student/MyPlanGroup'
import MyChallenges from './pages/student/MyChallenges'
import MyChallengeGroup from './pages/student/MyChallengeGroup'
import ChallengeDetail from './pages/student/ChallengeDetail'
import Community from './pages/student/Community'
import PlanDetail from './pages/student/PlanDetail'
import Maxes from './pages/student/Maxes'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route
            path="/coach"
            element={
              <ProtectedRoute role="coach">
                <CoachLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="planificaciones" replace />} />
            <Route path="plantillas" element={<Templates />} />
            <Route path="plantillas/importar" element={<ImportTemplates />} />
            <Route path="desafios/importar" element={<ImportTemplates kind="challenges" />} />
            <Route path="plantillas/nueva" element={<TemplateEditor />} />
            <Route path="plantillas/:id" element={<TemplateEditor />} />
            <Route path="planificaciones" element={<Plans />} />
            <Route path="planificaciones/nueva" element={<PlanEditor />} />
            <Route path="planificaciones/:id" element={<PlanEditor />} />
            <Route path="alumnos" element={<Students />} />
            <Route path="alumnos/:id" element={<StudentDetail />} />
            <Route path="ejercicios" element={<Exercises />} />
            <Route path="mensajes" element={<Messages />} />
            <Route path="desafios" element={<Challenges />} />
            <Route path="desafios/nueva" element={<ChallengeEditor />} />
            <Route path="desafios/:id" element={<ChallengeEditor />} />
          </Route>

          <Route
            path="/alumno"
            element={
              <ProtectedRoute role="student">
                <StudentLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Home />} />
            <Route path="planificaciones" element={<MyPlans />} />
            <Route path="planificaciones/grupo/:groupKey" element={<MyPlanGroup />} />
            <Route path="planificaciones/:id" element={<PlanDetail />} />
            <Route path="desafios" element={<MyChallenges />} />
            <Route path="desafios/grupo/:groupKey" element={<MyChallengeGroup />} />
            <Route path="desafios/:id" element={<ChallengeDetail />} />
            <Route path="comunidad" element={<Community />} />
            <Route path="marcas" element={<Maxes />} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
