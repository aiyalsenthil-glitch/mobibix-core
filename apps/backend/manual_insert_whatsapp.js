const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
require('dotenv').config(); // Load environment variables

// --- Configuration ---
const TENANT_ID = 'cmletvi280000okle8frjy21j';
const WABA_ID = '2390091688105540';
const PHONE_NUMBER_ID = '1042097638975961';
const PHONE_NUMBER = '91xxxxxxxxx'; // Replace with actual number if known, or leave generic
const ACCESS_TOKEN = 'REDACTED_HISTORICAL_META_TOKEN_H01';
const MASTER_KEY = process.env.ENCRYPTION_MASTER_KEY; // Must be set in .env or passed here

// --- Encryption Helper (Same as backend) ---
const IV_LENGTH = 16;
const ALGORITHM = 'aes-256-gcm';

function encrypt(text) {
  if (!MASTER_KEY) throw new Error('ENCRYPTION_MASTER_KEY is not set');
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = crypto.scryptSync(MASTER_KEY, 'salt', 32);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

const prisma = new PrismaClient();

async function main() {
  console.log(`Encrypting token for Tenant: ${TENANT_ID}...`);
  const encryptedAccessToken = encrypt(ACCESS_TOKEN);

  console.log(`Upserting WhatsApp Configuration...`);
  const result = await prisma.whatsAppPhoneNumber.upsert({
    where: {
      tenantId_phoneNumberId: {
        tenantId: TENANT_ID,
        phoneNumberId: PHONE_NUMBER_ID,
      },
    },
    update: {
      wabaId: WABA_ID,
      encryptedAccessToken: encryptedAccessToken,
      setupStatus: 'ACTIVE',
      isActive: true,
      updatedAt: new Date(),
    },
    create: {
      tenantId: TENANT_ID,
      phoneNumberId: PHONE_NUMBER_ID,
      phoneNumber: PHONE_NUMBER,
      wabaId: WABA_ID,
      purpose: 'DEFAULT',
      encryptedAccessToken: encryptedAccessToken,
      setupStatus: 'ACTIVE',
      isActive: true,
      isDefault: true,
    },
  });

  console.log('✅ Configuration Saved Successfully!');
  console.log(result);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
