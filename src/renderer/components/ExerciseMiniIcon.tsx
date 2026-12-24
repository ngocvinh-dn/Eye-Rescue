import type { ExerciseId } from '@shared/types'

interface ExerciseMiniIconProps {
  exerciseId: ExerciseId
  className?: string
}

export function ExerciseMiniIcon({ exerciseId, className = 'h-4 w-4' }: ExerciseMiniIconProps) {
  switch (exerciseId) {
    case 'circle':
      return (
        <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M15.5 10A5.5 5.5 0 1 1 13 5.4"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M13.5 3.2L14 6.2L11 5.9"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'horizontal':
      return (
        <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M4 10H16" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <path
            d="M6.8 7.2L4 10L6.8 12.8M13.2 7.2L16 10L13.2 12.8"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'vertical':
      return (
        <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M10 4V16" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <path
            d="M7.2 6.8L10 4L12.8 6.8M7.2 13.2L10 16L12.8 13.2"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'figure8':
      return (
        <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M6.5 13C4.8 13 3.5 11.7 3.5 10C3.5 8.3 4.8 7 6.5 7C8.4 7 9.4 8.8 10 10C10.6 11.2 11.6 13 13.5 13C15.2 13 16.5 11.7 16.5 10C16.5 8.3 15.2 7 13.5 7C11.6 7 10.6 8.8 10 10C9.4 11.2 8.4 13 6.5 13Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'zigzag':
      return (
        <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M3 13.5L6.5 6.5L10 13.5L13.5 6.5L17 13.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'spiral':
      return (
        <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M10 10C10 9.1 10.8 8.5 11.6 8.8C12.7 9.2 13 10.6 12.4 11.6C11.6 13 9.7 13.3 8.4 12.4C6.7 11.3 6.4 8.8 7.7 7.1C9.2 5.1 12.1 4.9 14.1 6.4C16.3 8.1 16.6 11.5 14.8 13.9"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      )
  }
}
