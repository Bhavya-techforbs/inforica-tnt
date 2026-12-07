import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

const url = process.env.DATABASE_URL!.replace(/^mysql:\/\//, 'mariadb://');
const adapter = new PrismaMariaDb(url);
const prisma = new PrismaClient({ adapter });

async function main() {
  const email = 'bhavya.doshi@techforbs.com';
  const plainPassword = 'password123';

  const hashedPassword = await bcrypt.hash(plainPassword, 10);

  const existing = await prisma.employee.findUnique({
    where: { email },
  });

  let superAdmin;
  if (existing) {
    console.log(`User ${email} already exists (id: ${existing.id}). Updating to super_admin and updating password...`);
    superAdmin = await prisma.employee.update({
      where: { email },
      data: {
        role: 'super_admin',
        password: hashedPassword,
        twoFactorEnabled: false,
      },
    });
  } else {
    console.log(`Creating new super_admin with email ${email}...`);
    superAdmin = await prisma.employee.create({
      data: {
        firstName: 'Bhavya',
        lastName: 'Doshi',
        email,
        password: hashedPassword,
        role: 'super_admin',
        twoFactorEnabled: false,
      },
    });
  }

  // Verify bcrypt password matches
  const isMatch = await bcrypt.compare(plainPassword, superAdmin.password);
  console.log('Super admin created/updated successfully:');
  console.log({
    id: superAdmin.id,
    name: `${superAdmin.firstName} ${superAdmin.lastName}`,
    email: superAdmin.email,
    role: superAdmin.role,
    passwordVerified: isMatch,
  });
}

main()
  .catch((e) => {
    console.error('Error creating super admin:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
