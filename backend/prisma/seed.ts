import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // 1. Seed Roles
  const roles = [
    { name: 'SUPER_ADMIN' as const, description: 'Full system administrator' },
    { name: 'CHURCH_ADMIN' as const, description: 'Church office & ministry administrator' },
    { name: 'CHURCH_MEMBER' as const, description: 'Registered church member' },
  ];
  for (const r of roles) {
    await prisma.userRole.upsert({
      where: { name: r.name },
      update: {},
      create: r,
    });
  }

  // 2. Seed Song Categories
  const categories = [
    'Tamil Worship',
    'English Worship',
    'Traditional Hymns',
    'Christmas',
    'Easter',
    'Youth Fellowship',
    "Children's Songs",
    'Special Worship',
  ];
  for (const name of categories) {
    await prisma.songCategory.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // 3. Seed Verified Wikimedia Commons Mudalur Church Media
  const existingMedia = await prisma.churchMedia.count();
  if (existingMedia === 0) {
    await prisma.churchMedia.createMany({
      data: [
        {
          imageTitle: 'C.S.I. St. Michael and All Angels Church Tower, Mudalur',
          imageCategory: 'HERO',
          imageUrl:
            'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4e/St_Michaels_and_All_Angels_Church%2C_Mudalur%2C_Tamil_Nadu%2C_India_%282%29.jpg/1280px-St_Michaels_and_All_Angels_Church%2C_Mudalur%2C_Tamil_Nadu%2C_India_%282%29.jpg',
          description: 'Iconic Gothic church tower of C.S.I. St. Michael and All Angels Church, Mudalur.',
          source: 'https://commons.wikimedia.org/wiki/File:St_Michaels_and_All_Angels_Church,_Mudalur,_Tamil_Nadu,_India_(2).jpg',
          photographer: 'Wikimedia Commons Contributor',
          license: 'CC BY-SA 4.0',
          approvalStatus: 'APPROVED',
        },
        {
          imageTitle: 'C.S.I. St. Michael and All Angels Church Exterior, Mudalur',
          imageCategory: 'EXTERIOR',
          imageUrl:
            'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/St_Michaels_and_All_Angels_Church%2C_Mudalur%2C_Tamil_Nadu%2C_India.jpg/1280px-St_Michaels_and_All_Angels_Church%2C_Mudalur%2C_Tamil_Nadu%2C_India.jpg',
          description: 'Exterior view of C.S.I. St. Michael and All Angels Church, Mudalur, Tamil Nadu.',
          source: 'https://commons.wikimedia.org/wiki/File:St_Michaels_and_All_Angels_Church,_Mudalur,_Tamil_Nadu,_India.jpg',
          photographer: 'Wikimedia Commons Contributor',
          license: 'CC BY-SA 4.0',
          approvalStatus: 'APPROVED',
        },
        {
          imageTitle: 'C.S.I. St. Michael and All Angels Church Interior (2012)',
          imageCategory: 'INTERIOR',
          imageUrl:
            'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/St.Michael%27s_and_all_Angels_Church_%28inside_view%29%2C_Mudalur_2012.JPG/1280px-St.Michael%27s_and_all_Angels_Church_%28inside_view%29%2C_Mudalur_2012.JPG',
          description: 'Sanctuary and nave interior of St. Michael and All Angels Church, Mudalur.',
          source: 'https://commons.wikimedia.org/wiki/File:St.Michael%27s_and_all_Angels_Church_(inside_view),_Mudalur_2012.JPG',
          photographer: 'Wikimedia Commons Contributor',
          license: 'CC BY-SA 3.0',
          approvalStatus: 'APPROVED',
        },
        {
          imageTitle: 'C.S.I. St. Michael and All Angels Church Architecture, Mudalur',
          imageCategory: 'ARCHITECTURE',
          imageUrl:
            'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/St_Michaels_and_All_Angels_Church%2C_Mudalur%2C_Tamil_Nadu%2C_India_%283%29.jpg/1280px-St_Michaels_and_All_Angels_Church%2C_Mudalur%2C_Tamil_Nadu%2C_India_%283%29.jpg',
          description: 'Gothic arches and architectural facade of St. Michael and All Angels Church, Mudalur.',
          source: 'https://commons.wikimedia.org/wiki/File:St_Michaels_and_All_Angels_Church,_Mudalur,_Tamil_Nadu,_India_(3).jpg',
          photographer: 'Wikimedia Commons Contributor',
          license: 'CC BY-SA 4.0',
          approvalStatus: 'APPROVED',
        },
      ],
    });
  }

  console.log('Seed completed for CSI Mudalur Church.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
