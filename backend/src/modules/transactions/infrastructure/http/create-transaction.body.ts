import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CustomerBody {
  @ApiProperty({ example: 'Ana Pérez' })
  @Transform(trim)
  @IsString()
  @Length(3, 120)
  fullName: string;

  @ApiProperty({ example: 'ana@example.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @Length(3, 254)
  email: string;

  @ApiProperty({ example: '3001234567', description: 'Colombian mobile, 10 digits' })
  @Matches(/^3\d{9}$/, { message: 'phone must be a 10-digit Colombian mobile number' })
  phone: string;
}

export class DeliveryBody {
  @ApiProperty({ example: 'Calle 10 # 20-30' })
  @Transform(trim)
  @IsString()
  @Length(5, 200)
  address: string;

  @ApiProperty({ example: 'Medellín' })
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  city: string;

  @ApiProperty({ example: 'Antioquia' })
  @Transform(trim)
  @IsString()
  @Length(2, 80)
  region: string;
}

/**
 * No amounts here on purpose: the API prices the order itself.
 * No card data either: only the token created in the browser.
 */
export class CreateTransactionBody {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  productId: string;

  @ApiProperty({ minimum: 1, maximum: 100 })
  @IsInt()
  @Min(1)
  @Max(100)
  quantity: number;

  @ApiProperty({ type: CustomerBody })
  @ValidateNested()
  @Type(() => CustomerBody)
  customer: CustomerBody;

  @ApiProperty({ type: DeliveryBody })
  @ValidateNested()
  @Type(() => DeliveryBody)
  delivery: DeliveryBody;

  @ApiProperty({ description: 'Card token created in the browser with the public key' })
  @IsString()
  @Length(1, 128)
  cardToken: string;

  @ApiProperty({ description: 'Acceptance token of the end-user policy' })
  @IsString()
  @Length(1, 2048)
  acceptanceToken: string;

  @ApiProperty({ description: 'Acceptance token of the personal data authorization' })
  @IsString()
  @Length(1, 2048)
  personalDataToken: string;
}
