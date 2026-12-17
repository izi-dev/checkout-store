import { INestApplication, ValidationPipe, type Provider, type Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';

/** A real Nest HTTP app (same prefix and validation as main.ts) around given controllers. */
export const createHttpApp = async (
  controllers: Type[],
  providers: Provider[],
): Promise<INestApplication> => {
  const moduleRef = await Test.createTestingModule({ controllers, providers }).compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.init();
  return app;
};
