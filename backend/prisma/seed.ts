import { PrismaClient, Role, TableStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Users
  const ownerPassword = await bcrypt.hash('owner123', 12);
  const adminPassword = await bcrypt.hash('admin123', 12);
  const cashierPassword = await bcrypt.hash('cashier123', 12);
  const kitchenPassword = await bcrypt.hash('kitchen123', 12);

  const owner = await prisma.user.upsert({
    where: { email: 'owner@restaurant.com' },
    update: {},
    create: {
      email: 'owner@restaurant.com',
      password: ownerPassword,
      name: 'Restaurant Owner',
      role: Role.OWNER,
      phone: '0812345678',
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@restaurant.com' },
    update: {},
    create: {
      email: 'admin@restaurant.com',
      password: adminPassword,
      name: 'Admin Staff',
      role: Role.ADMIN,
      phone: '0823456789',
    },
  });

  await prisma.user.upsert({
    where: { email: 'cashier@restaurant.com' },
    update: {},
    create: {
      email: 'cashier@restaurant.com',
      password: cashierPassword,
      name: 'Cashier Staff',
      role: Role.CASHIER,
      phone: '0834567890',
    },
  });

  await prisma.user.upsert({
    where: { email: 'kitchen@restaurant.com' },
    update: {},
    create: {
      email: 'kitchen@restaurant.com',
      password: kitchenPassword,
      name: 'Kitchen Staff',
      role: Role.KITCHEN,
      phone: '0845678901',
    },
  });

  console.log('✅ Users seeded');

  // Categories
  const categories = await Promise.all([
    prisma.category.upsert({
      where: { id: 'cat-appetizers' },
      update: {},
      create: {
        id: 'cat-appetizers',
        name: 'Appetizers',
        description: 'Start your meal right',
        sortOrder: 1,
      },
    }),
    prisma.category.upsert({
      where: { id: 'cat-main-course' },
      update: {},
      create: {
        id: 'cat-main-course',
        name: 'Main Course',
        description: 'Hearty main dishes',
        sortOrder: 2,
      },
    }),
    prisma.category.upsert({
      where: { id: 'cat-desserts' },
      update: {},
      create: {
        id: 'cat-desserts',
        name: 'Desserts',
        description: 'Sweet endings',
        sortOrder: 3,
      },
    }),
    prisma.category.upsert({
      where: { id: 'cat-beverages' },
      update: {},
      create: {
        id: 'cat-beverages',
        name: 'Beverages',
        description: 'Refreshing drinks',
        sortOrder: 4,
      },
    }),
  ]);

  console.log('✅ Categories seeded');

  // Menus
  const menuItems = [
    // Appetizers
    { id: 'menu-spring-rolls', categoryId: 'cat-appetizers', name: 'Spring Rolls', description: 'Crispy vegetable spring rolls with sweet chili sauce', price: 89, isPopular: true },
    { id: 'menu-soup-tom-yum', categoryId: 'cat-appetizers', name: 'Tom Yum Soup', description: 'Spicy Thai lemongrass soup with mushrooms', price: 120, isPopular: true },
    { id: 'menu-satay', categoryId: 'cat-appetizers', name: 'Chicken Satay', description: 'Grilled chicken skewers with peanut sauce', price: 149 },
    { id: 'menu-salad', categoryId: 'cat-appetizers', name: 'Green Papaya Salad', description: 'Fresh papaya salad with chili and lime', price: 99 },
    // Main Course
    { id: 'menu-pad-thai', categoryId: 'cat-main-course', name: 'Pad Thai', description: 'Classic Thai stir-fried noodles with prawns', price: 180, isPopular: true },
    { id: 'menu-green-curry', categoryId: 'cat-main-course', name: 'Green Curry', description: 'Aromatic green curry with chicken and vegetables', price: 195, isPopular: true },
    { id: 'menu-basil-rice', categoryId: 'cat-main-course', name: 'Basil Fried Rice', description: 'Stir-fried rice with holy basil and egg', price: 160 },
    { id: 'menu-massaman', categoryId: 'cat-main-course', name: 'Massaman Curry', description: 'Rich southern Thai curry with beef and potatoes', price: 220 },
    { id: 'menu-pineapple-rice', categoryId: 'cat-main-course', name: 'Pineapple Fried Rice', description: 'Fragrant rice served in a pineapple half', price: 185 },
    { id: 'menu-grilled-fish', categoryId: 'cat-main-course', name: 'Grilled Sea Bass', description: 'Whole sea bass with spicy herb sauce', price: 350 },
    // Desserts
    { id: 'menu-mango-sticky', categoryId: 'cat-desserts', name: 'Mango Sticky Rice', description: 'Sweet sticky rice with fresh mango and coconut cream', price: 120, isPopular: true },
    { id: 'menu-coconut-ice', categoryId: 'cat-desserts', name: 'Coconut Ice Cream', description: 'Homemade coconut ice cream with toppings', price: 89 },
    { id: 'menu-pandan-cake', categoryId: 'cat-desserts', name: 'Pandan Layer Cake', description: 'Light pandan sponge with coconut cream layers', price: 95 },
    // Beverages
    { id: 'menu-thai-tea', categoryId: 'cat-beverages', name: 'Thai Iced Tea', description: 'Creamy Thai tea with condensed milk', price: 65, isPopular: true },
    { id: 'menu-lemonade', categoryId: 'cat-beverages', name: 'Fresh Lemonade', description: 'Freshly squeezed lemonade with mint', price: 75 },
    { id: 'menu-coconut-water', categoryId: 'cat-beverages', name: 'Fresh Coconut', description: 'Young coconut water served chilled', price: 85 },
    { id: 'menu-singha', categoryId: 'cat-beverages', name: 'Singha Beer', description: 'Thai premium lager 330ml', price: 95 },
    { id: 'menu-water', categoryId: 'cat-beverages', name: 'Drinking Water', description: 'Purified water 500ml', price: 20 },
  ];

  for (const item of menuItems) {
    await prisma.menu.upsert({
      where: { id: item.id },
      update: {},
      create: {
        id: item.id,
        categoryId: item.categoryId,
        name: item.name,
        description: item.description,
        price: item.price,
        isPopular: item.isPopular || false,
        isAvailable: true,
      },
    });
  }

  console.log('✅ Menu items seeded');

  // Tables
  const tables = [];
  for (let i = 1; i <= 12; i++) {
    const tableNumber = `T${i.toString().padStart(2, '0')}`;
    tables.push(
      await prisma.restaurantTable.upsert({
        where: { tableNumber },
        update: {},
        create: {
          tableNumber,
          name: `Table ${i}`,
          capacity: i <= 4 ? 2 : i <= 8 ? 4 : 6,
          status: TableStatus.AVAILABLE,
          floor: i <= 6 ? 1 : 2,
        },
      })
    );
  }

  console.log('✅ Tables seeded');
  console.log('🎉 Seeding complete!');
  console.log('\n📋 Login credentials:');
  console.log('  Owner:   owner@restaurant.com / owner123');
  console.log('  Admin:   admin@restaurant.com / admin123');
  console.log('  Cashier: cashier@restaurant.com / cashier123');
  console.log('  Kitchen: kitchen@restaurant.com / kitchen123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
