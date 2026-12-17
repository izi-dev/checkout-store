import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiProperty, ApiTags } from '@nestjs/swagger';
import { map } from '../../../../shared/domain/result.js';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result-to-http.js';
import { GetCustomerUseCase } from '../../application/get-customer.use-case.js';
import { Customer, maskEmail, maskPhone } from '../../domain/customer.js';

export class CustomerResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() fullName: string;
  @ApiProperty({ example: 'a***@example.com' }) email: string;
  @ApiProperty({ example: '******4567' }) phone: string;

  static from(customer: Customer): CustomerResponse {
    return Object.assign(new CustomerResponse(), {
      id: customer.id,
      fullName: customer.fullName,
      email: maskEmail(customer.email),
      phone: maskPhone(customer.phone),
    });
  }
}

@ApiTags('customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly getCustomer: GetCustomerUseCase) {}

  /** Personal data is masked: this is an unauthenticated public API. */
  @Get(':id')
  @ApiOkResponse({ type: CustomerResponse })
  @ApiNotFoundResponse()
  async findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<CustomerResponse> {
    return unwrapOrThrow(map(await this.getCustomer.execute(id), CustomerResponse.from));
  }
}
