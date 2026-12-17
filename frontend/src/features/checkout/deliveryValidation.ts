export interface DeliveryInfo {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  region: string;
}

export type DeliveryErrors = Partial<Record<keyof DeliveryInfo, string>>;

export const emptyDelivery: DeliveryInfo = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  region: '',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Colombian mobile numbers: 10 digits starting with 3. */
const PHONE = /^3\d{9}$/;

export const validateDelivery = (info: DeliveryInfo): DeliveryErrors => {
  const errors: DeliveryErrors = {};
  if (info.fullName.trim().length < 3) errors.fullName = 'Escribe tu nombre completo';
  if (!EMAIL.test(info.email.trim())) errors.email = 'Escribe un correo válido';
  if (!PHONE.test(info.phone.replace(/\s/g, ''))) errors.phone = 'Escribe un celular de 10 dígitos';
  if (info.address.trim().length < 5) errors.address = 'Escribe la dirección de entrega';
  if (info.city.trim().length < 2) errors.city = 'Escribe la ciudad';
  if (info.region.trim().length < 2) errors.region = 'Escribe el departamento';
  return errors;
};

export const hasErrors = (errors: object): boolean => Object.keys(errors).length > 0;
