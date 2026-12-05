export type AccountAddressInput = {
  zipCode: string; street: string; number: string; complement: string
  neighborhood: string; city: string; state: string; main: boolean
}
export type CompleteAccountInput = {
  firstName: string; lastName: string; cellphone: string; dateOfBirth: string; cpf: string
  address: AccountAddressInput
}

export function digits(value: string): string { return value.replace(/\D/g, '') }

export function validateCpf(value: string): boolean {
  const cpf = digits(value)
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false
  for (let length = 9; length <= 10; length++) {
    const total = [...cpf.slice(0, length)].reduce((sum, digit, index) => sum + Number(digit) * (length + 1 - index), 0)
    const check = (total * 10) % 11 % 10
    if (check !== Number(cpf[length])) return false
  }
  return true
}

export function completeAccountPayload(input: CompleteAccountInput) {
  return {
    first_name: input.firstName.trim(), last_name: input.lastName.trim(),
    cellphone: digits(input.cellphone), date_of_birth: input.dateOfBirth,
    cpf: digits(input.cpf),
    address: {
      zip_code: digits(input.address.zipCode), street: input.address.street.trim(),
      number: input.address.number.trim(), complement: input.address.complement.trim(),
      neighborhood: input.address.neighborhood.trim(), city: input.address.city.trim(),
      state: input.address.state.trim().toUpperCase(), main: input.address.main,
    },
  }
}
