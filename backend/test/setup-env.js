process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'secreto-local-de-prueba';
process.env.DATABASE_URL = '';
delete process.env.VERCEL;
