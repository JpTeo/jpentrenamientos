import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { ArrowRight, CalendarDays, Check, ChevronLeft, Hourglass } from 'lucide-react'
import { db } from '../../firebase/config'
import { useAuth } from '../../contexts/useAuth'
import { countExercises } from '../../lib/planItems'
import { groupPlansByTitle } from '../../lib/planGroups'
import { formatShortDate, isExpired, isPending, pointsLabel } from '../../lib/challenges'

// A multi-day challenge ("Desafío piernas - Día 1", "- Día 2"…) shown like a
// multi-day planificación: pick the day you want to do.
export default function MyChallengeGroup() {
  const { groupKey } = useParams()
  const { user, profile } = useAuth()
  const coachId = profile?.createdBy
  const [challenges, setChallenges] = useState([])
  const [completions, setCompletions] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!coachId) return
    const q = query(collection(db, 'challenges'), where('coachId', '==', coachId))
    return onSnapshot(
      q,
      (snap) => {
        setChallenges(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
        setLoading(false)
      },
      () => setLoading(false),
    )
  }, [coachId])

  useEffect(() => {
    const q = query(collection(db, 'challengeCompletions'), where('studentId', '==', user.uid))
    return onSnapshot(q, (snap) => {
      setCompletions(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    })
  }, [user.uid])

  const completionById = useMemo(() => {
    const map = new Map()
    for (const c of completions) map.set(c.challengeId, c)
    return map
  }, [completions])

  const decodedKey = decodeURIComponent(groupKey || '').toLowerCase()
  const group = useMemo(() => {
    const groups = groupPlansByTitle(challenges)
    const found = groups.find((g) => g.groupTitle.toLowerCase() === decodedKey)
    if (!found) return null
    // Days the student can still do, plus the ones they already sent.
    const days = found.plans.filter(
      (c) => completionById.has(c.id) || (c.active && !isExpired(c.endDate)),
    )
    return days.length > 0 ? { ...found, plans: days } : null
  }, [challenges, decodedKey, completionById])

  return (
    <section className="mt-12 max-w-3xl">
      <Link
        to="/alumno/desafios"
        className="mb-8 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" /> Volver a desafíos
      </Link>

      {loading && coachId ? (
        <p className="text-sm text-muted-foreground">Cargando…</p>
      ) : !group ? (
        <p className="text-sm text-muted-foreground">No se encontró este desafío.</p>
      ) : (
        <>
          <p className="font-mono text-xs tracking-[0.2em] text-accent-foreground uppercase">
            Sumá puntos
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight">{group.groupTitle}</h1>
          <p className="mt-3 text-muted-foreground">Elegí el día que querés hacer.</p>

          <div className="mt-10 flex flex-col gap-3">
            {group.plans.map((c) => {
              const completion = completionById.get(c.id)
              const waiting = completion && isPending(completion)
              return (
                <Link
                  key={c.id}
                  to={`/alumno/desafios/${c.id}`}
                  className="group flex items-center gap-4 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-muted"
                >
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <CalendarDays className="size-5" aria-hidden="true" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{c.dayLabel || c.title}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {countExercises(c.items)} ejercicios ·{' '}
                      {c.endDate ? `hasta el ${formatShortDate(c.endDate)}` : 'sin fecha límite'}
                    </p>
                    {completion ? (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-primary">
                        {waiting ? (
                          <>
                            <Hourglass className="size-3" aria-hidden="true" /> Esperando
                            aprobación
                          </>
                        ) : (
                          <>
                            <Check className="size-3" aria-hidden="true" /> Aprobado
                          </>
                        )}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-xs font-semibold text-primary">
                        +{pointsLabel(c.points)}
                      </p>
                    )}
                  </div>
                  <ArrowRight
                    className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}
