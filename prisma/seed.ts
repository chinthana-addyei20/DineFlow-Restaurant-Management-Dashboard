import "dotenv/config";
import { PrismaClient, OrderStatus } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcrypt";

/**
 * Seeds DUMMY data only: 18 customers (3 with no orders) and 42 orders.
 * Names, phone numbers (90000 00xxx) and @example.com emails are all invented.
 * Running it again wipes customers/orders and recreates them (users are kept).
 */

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set. Copy .env.example to .env first.");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const customers = [
  { name: "Aarav Sharma", address: "12 MG Road, Bengaluru" },
  { name: "Priya Nair", address: "45 Lake View Apartments, Kochi" },
  { name: "Rohan Mehta", address: "7 Park Street, Kolkata" },
  { name: "Sneha Reddy", address: "88 Jubilee Hills, Hyderabad" },
  { name: "Vikram Singh", address: "21 Civil Lines, Jaipur" },
  { name: "Ananya Iyer", address: "9 Anna Nagar, Chennai" },
  { name: "Karthik Gowda", address: "3 Jayanagar 4th Block, Bengaluru" },
  { name: "Meera Kapoor", address: "56 Sector 17, Chandigarh" },
  { name: "Arjun Patel", address: "14 Satellite Road, Ahmedabad" },
  { name: "Divya Menon", address: "32 Marine Drive, Kochi" },
  { name: "Imran Khan", address: "6 Hazratganj, Lucknow" },
  { name: "Lakshmi Narayan", address: "27 T Nagar, Chennai" },
  { name: "Neha Joshi", address: "18 Koregaon Park, Pune" },
  { name: "Siddharth Rao", address: "41 Indiranagar, Bengaluru" },
  { name: "Fatima Sheikh", address: "5 Bandra West, Mumbai" },
  { name: "Harish Kumar", address: "63 Gandhi Nagar, Mangaluru" },
  { name: "Pooja Bhat", address: "10 Car Street, Puttur" },
  { name: "Tanvi Desai", address: "29 Alkapuri, Vadodara" },
];

// How many orders each customer gets (same order as above). Sum = 42. Last three are 0.
const orderCounts = [5, 4, 3, 4, 2, 3, 4, 2, 3, 2, 1, 3, 1, 2, 3, 0, 0, 0];

const dishes = [
  ["Butter Chicken", 320], ["Paneer Tikka", 260], ["Veg Biryani", 240], ["Chicken Biryani", 290],
  ["Masala Dosa", 120], ["Garlic Naan x2", 90], ["Dal Makhani", 210], ["Gobi Manchurian", 180],
  ["Fish Curry Meals", 340], ["Mango Lassi", 90], ["Gulab Jamun", 80], ["Chilli Paneer", 230],
] as const;

function statusFor(index: number): OrderStatus {
  const r = index % 10;
  if (r < 4) return OrderStatus.DELIVERED; // 40%
  if (r < 7) return OrderStatus.PENDING; // 30%
  return OrderStatus.CANCELLED; // 30%
}

async function main() {
  await prisma.order.deleteMany();
  await prisma.customer.deleteMany();

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  let orderIndex = 0;

  for (let i = 0; i < customers.length; i++) {
    const c = customers[i];
    const customer = await prisma.customer.create({
      data: {
        name: c.name,
        phone: `90000${String(100 + i).padStart(5, "0")}`,
        email: `${c.name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`,
        address: c.address,
        createdAt: new Date(now - (120 - i * 3) * day),
      },
    });

    for (let n = 0; n < orderCounts[i]; n++) {
      const first = dishes[(orderIndex * 3) % dishes.length];
      const second = dishes[(orderIndex * 5 + 1) % dishes.length];
      const qty = (orderIndex % 3) + 1;
      await prisma.order.create({
        data: {
          orderNumber: `DF-${String(1001 + orderIndex)}`,
          status: statusFor(orderIndex),
          itemsSummary: `${first[0]} x${qty}, ${second[0]}`,
          totalAmount: (first[1] * qty + second[1]).toFixed(2),
          createdAt: new Date(now - ((orderIndex * 2 + n) % 60) * day - orderIndex * 3600 * 1000),
          customerId: customer.id,
        },
      });
      orderIndex++;
    }
  }

  // A demo login so you can open the dashboard immediately after seeding.
  await prisma.user.upsert({
    where: { email: "demo@dineflow.test" },
    update: {},
    create: {
      name: "Demo Manager",
      email: "demo@dineflow.test",
      passwordHash: await bcrypt.hash("Demo@1234", 12),
    },
  });

  const [c, o, zero] = await Promise.all([
    prisma.customer.count(),
    prisma.order.count(),
    prisma.customer.count({ where: { orders: { none: {} } } }),
  ]);
  console.log(`Seeded ${c} customers (${zero} with no orders) and ${o} orders.`);
  console.log("Demo login: demo@dineflow.test / Demo@1234");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
