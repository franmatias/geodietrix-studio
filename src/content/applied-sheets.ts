import { appliedProfiles, buildAppliedExercise } from './applied-profiles'
import { workshopSheets } from './workshop-sheets'
import { transmissionSheets } from './transmission-sheets'
import { engineSheets } from './engine-sheets'
import { architectureSheets } from './architecture-sheets'

export const appliedSheets = [...appliedProfiles, ...workshopSheets, ...transmissionSheets, ...engineSheets, ...architectureSheets]
export const appliedExercises = appliedSheets.map(buildAppliedExercise)
