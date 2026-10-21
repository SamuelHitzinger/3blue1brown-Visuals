import { useCallback, useEffect, useState } from 'react'
import type { StudyPlan } from '../../../shared/study-plan'
import { addCourse, coursesKey, deleteCourse, loadCourses } from './courses'
import type { Curriculum, SubjectColor } from './curriculum'
import type { Lesson } from './data'
import { addSubjectTopic, appendSubjectMaterials, deleteSubjectLesson, deleteSubjectTopic, loadSubjectPlans, removeGeneratedCourseLessons, subjectPlansKey } from './subjectPlans'
import type { CourseLessonRef, SubjectPlans, TopicParent } from './subjectPlans'

const saveCourses = (courses: Curriculum) => localStorage.setItem(coursesKey, JSON.stringify({ version: 2, ...courses }))
const savePlans = (plans: SubjectPlans) => localStorage.setItem(subjectPlansKey, JSON.stringify(plans))

/**
 * Courses (`aha-courses-v1`) and their uploaded material, topics, and lessons (`aha-subject-plans-v1`).
 * Changes apply immediately; `storageNote` explains when the browser could not save them.
 * Lessons whose videos have finished generating are removed from their course.
 */
export function useCourses(lessons: Lesson[]) {
  const [courses, setCourses] = useState(() => loadCourses(localStorage))
  const [plans, setPlans] = useState(() => loadSubjectPlans(localStorage, courses))
  const [storageNote, setStorageNote] = useState('')

  const updatePlans = useCallback((next: SubjectPlans) => {
    setPlans(next)
    try { savePlans(next); setStorageNote('') }
    catch { setStorageNote('Your course material is available for this session, but the browser could not save it. Keep this page open to retain your material.') }
  }, [])

  useEffect(() => {
    const next = removeGeneratedCourseLessons(plans, lessons)
    if (next !== plans) updatePlans(next)
  }, [lessons, plans, updatePlans])

  /** Add a course and return its id. Throws for empty or duplicate names. */
  const create = (name: string, color: SubjectColor) => {
    const next = addCourse(courses, name, color)
    setCourses(next)
    try { saveCourses(next); setStorageNote('') }
    catch { setStorageNote('Your new course is available for this session, but the browser could not save it. Keep this page open to retain it.') }
    return next.subjects[next.subjects.length - 1].id
  }

  /** Delete a course with its material; its videos stay in the library. Returns the deleted course. */
  const remove = (id: string) => {
    const course = courses.subjects.find(course => course.id === id)
    if (!course) return
    const next = deleteCourse(courses, id)
    const remaining = { ...plans.subjects }
    delete remaining[id]
    const nextPlans = { ...plans, subjects: remaining }
    setCourses(next)
    setPlans(nextPlans)
    try { saveCourses(next); savePlans(nextPlans); setStorageNote('') }
    catch { setStorageNote('The course was removed for this session, but the browser could not save all changes.') }
    return course
  }

  return {
    courses, plans, storageNote, create, remove,
    addMaterial: (subjectId: string, material: StudyPlan[]) => updatePlans(appendSubjectMaterials(plans, subjectId, material)),
    addTopic: (subjectId: string, name: string, parent?: TopicParent) => updatePlans(addSubjectTopic(plans, subjectId, name, parent)),
    removeTopic: (subjectId: string, materialId: string, chapterId: string) => updatePlans(deleteSubjectTopic(plans, subjectId, materialId, chapterId)),
    removeLesson: (reference: CourseLessonRef) => updatePlans(deleteSubjectLesson(plans, reference)),
  }
}
