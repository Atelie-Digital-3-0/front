import test from 'node:test'
import assert from 'node:assert/strict'
import { validateCpf, completeAccountPayload } from '../src/services/accountContract.ts'
import { ApiError } from '../src/services/api.ts'
import { friendlyError } from '../src/services/errorMessages.ts'

test('CPF exige dígitos verificadores e rejeita sequências repetidas', () => {
  assert.equal(validateCpf('529.982.247-25'), true)
  assert.equal(validateCpf('11111111111'), false)
  assert.equal(validateCpf('52998224724'), false)
})

test('completude serializa os nomes e tipos exatos do backend', () => {
  const payload = completeAccountPayload({
    firstName: 'Ana', lastName: 'Silva', cellphone: '(84) 99999-9999', dateOfBirth: '1990-01-01', cpf: '529.982.247-25',
    address: { zipCode: '59965-000', street: 'Rua A', number: 'S/N', neighborhood: 'Centro', city: 'Alexandria', state: 'RN', complement: '', main: true },
  })
  assert.deepEqual(payload, {
    first_name: 'Ana', last_name: 'Silva', cellphone: '84999999999', date_of_birth: '1990-01-01', cpf: '52998224725',
    address: { zip_code: '59965000', street: 'Rua A', number: 'S/N', neighborhood: 'Centro', city: 'Alexandria', state: 'RN', complement: '', main: true },
  })
})

test('erros de cadastro exibem mensagens claras sem expor o erro cru', () => {
  assert.equal(friendlyError(new ApiError(409, 'Email is already registered', null), 'Falha'), 'Este e-mail já está em uso.')
  assert.equal(friendlyError(new ApiError(409, 'CPF or email is already registered', null), 'Falha'), 'Este CPF ou e-mail já está cadastrado.')
  assert.equal(friendlyError(new ApiError(403, 'ACCOUNT_INCOMPLETE', null), 'Falha'), 'Complete seu cadastro para continuar.')
})
