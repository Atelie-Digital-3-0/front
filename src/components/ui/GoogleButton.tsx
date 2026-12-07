import iconGoogle from '../../assets/google-icon-logo-svgrepo-com.svg'
import {Button} from './Button'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type ButtonGoogleProps = ButtonHTMLAttributes<HTMLButtonElement> & { children?: ReactNode }

export function ButtonGoogle({ children, ...props }: ButtonGoogleProps){
  return (
    <Button variant='google' {...props}>
      <img src={iconGoogle} alt="" className="w-5 h-5" />
      {children ?? 'Continuar com o Google'}
    </Button>
  )
}
