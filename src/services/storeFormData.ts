export function storeFormData(request: object, image?: File | null, banner?: File | null): FormData {
  const data = new FormData()
  data.append('request', new Blob([JSON.stringify(request)], { type: 'application/json' }))
  if (image) data.append('image', image)
  if (banner) data.append('banner', banner)
  return data
}
