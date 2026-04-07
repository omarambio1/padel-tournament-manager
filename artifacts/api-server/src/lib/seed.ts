import { db } from "@workspace/db";
import {
  usersTable,
  tournamentsTable,
  categoriesTable,
  pairsTable,
  groupsTable,
  groupPairsTable,
  standingsTable,
} from "@workspace/db";
import { eq, count } from "drizzle-orm";
import { hashPassword } from "./auth";
import { logger } from "./logger";

export async function seed() {
  // Check if already seeded
  const userCount = await db.select({ count: count() }).from(usersTable);
  if (userCount[0].count > 0) {
    logger.info("Database already seeded, skipping");
    return;
  }

  logger.info("Seeding database...");

  // Create users
  await db.insert(usersTable).values([
    {
      username: "admin",
      passwordHash: hashPassword("admin123"),
      name: "Administrador",
      role: "admin",
    },
    {
      username: "operador",
      passwordHash: hashPassword("op123"),
      name: "Operador Club",
      role: "operator",
    },
  ]);

  // Create a sample tournament
  const [tournament] = await db
    .insert(tournamentsTable)
    .values({
      name: "Torneo Club Padel 2024",
      venue: "Club de Pádel Central",
      startDate: "2024-06-15",
      endDate: "2024-06-16",
      status: "in_progress",
      description: "Torneo de verano con categorías masculinas y femeninas.",
    })
    .returning();

  // Create categories
  const [catOpen] = await db
    .insert(categoriesTable)
    .values({
      tournamentId: tournament.id,
      name: "Open",
      type: "open",
      isEnabled: true,
      groupFormat: "round_robin",
      pairsPerGroup: 4,
      qualifiersPerGroup: 2,
      pointsWin: 2,
      pointsLoss: 1,
      pointsWalkover: 0,
      hasBracket: true,
      allowManualFixture: false,
      status: "active",
    })
    .returning();

  const [catPrimera] = await db
    .insert(categoriesTable)
    .values({
      tournamentId: tournament.id,
      name: "Primera",
      type: "primera",
      isEnabled: true,
      groupFormat: "round_robin",
      pairsPerGroup: 4,
      qualifiersPerGroup: 2,
      pointsWin: 2,
      pointsLoss: 1,
      pointsWalkover: 0,
      hasBracket: true,
      allowManualFixture: false,
      status: "active",
    })
    .returning();

  const [catDamas] = await db
    .insert(categoriesTable)
    .values({
      tournamentId: tournament.id,
      name: "Damas A",
      type: "damas_a",
      isEnabled: true,
      groupFormat: "round_robin",
      pairsPerGroup: 3,
      qualifiersPerGroup: 2,
      pointsWin: 2,
      pointsLoss: 1,
      pointsWalkover: 0,
      hasBracket: false,
      allowManualFixture: false,
      status: "pending",
    })
    .returning();

  // Pairs for Open category
  const openPairs = [
    { name: "Lopez / Garcia", player1Name: "Carlos Lopez", player2Name: "Juan Garcia", seed: 1 },
    { name: "Martinez / Rodriguez", player1Name: "Pedro Martinez", player2Name: "Luis Rodriguez", seed: 2 },
    { name: "Sanchez / Fernandez", player1Name: "Diego Sanchez", player2Name: "Miguel Fernandez", seed: 3 },
    { name: "Torres / Jimenez", player1Name: "Andres Torres", player2Name: "Roberto Jimenez", seed: 4 },
    { name: "Moreno / Ruiz", player1Name: "Pablo Moreno", player2Name: "David Ruiz", seed: 5 },
    { name: "Alonso / Navarro", player1Name: "Sergio Alonso", player2Name: "Javier Navarro", seed: 6 },
    { name: "Dominguez / Castro", player1Name: "Fernando Dominguez", player2Name: "Antonio Castro", seed: 7 },
    { name: "Vega / Ramos", player1Name: "Oscar Vega", player2Name: "Raul Ramos", seed: 8 },
  ];

  const createdOpenPairs = [];
  for (const pair of openPairs) {
    const [p] = await db.insert(pairsTable).values({ ...pair, categoryId: catOpen.id, registrationStatus: "confirmed" }).returning();
    createdOpenPairs.push(p);
  }

  // Pairs for Primera category
  const primeraPairs = [
    { name: "Blanco / Negro", player1Name: "Hugo Blanco", player2Name: "Marco Negro", seed: 1 },
    { name: "Verde / Azul", player1Name: "Ivan Verde", player2Name: "Nicolas Azul", seed: 2 },
    { name: "Rojo / Amarillo", player1Name: "Tomas Rojo", player2Name: "Felipe Amarillo", seed: 3 },
    { name: "Gris / Marron", player1Name: "Mateo Gris", player2Name: "Bruno Marron", seed: 4 },
    { name: "Blanco / Gris", player1Name: "Rafael Blanco", player2Name: "Santiago Gris", seed: 5 },
    { name: "Ortega / Solis", player1Name: "Gabriel Ortega", player2Name: "Emilio Solis", seed: 6 },
  ];

  const createdPrimeraPairs = [];
  for (const pair of primeraPairs) {
    const [p] = await db.insert(pairsTable).values({ ...pair, categoryId: catPrimera.id, registrationStatus: "confirmed" }).returning();
    createdPrimeraPairs.push(p);
  }

  // Pairs for Damas category
  const damasPairs = [
    { name: "Silva / Costa", player1Name: "Maria Silva", player2Name: "Ana Costa", seed: 1 },
    { name: "Pinto / Lima", player1Name: "Sofia Pinto", player2Name: "Laura Lima", seed: 2 },
    { name: "Soto / Mora", player1Name: "Claudia Soto", player2Name: "Isabella Mora", seed: 3 },
  ];

  for (const pair of damasPairs) {
    await db.insert(pairsTable).values({ ...pair, categoryId: catDamas.id, registrationStatus: "confirmed" });
  }

  // Generate groups for Open (2 groups of 4)
  const [groupA] = await db.insert(groupsTable).values({ categoryId: catOpen.id, name: "Grupo A", order: 1 }).returning();
  const [groupB] = await db.insert(groupsTable).values({ categoryId: catOpen.id, name: "Grupo B", order: 2 }).returning();

  const groupAPairs = createdOpenPairs.slice(0, 4);
  const groupBPairs = createdOpenPairs.slice(4, 8);

  for (let i = 0; i < groupAPairs.length; i++) {
    await db.insert(groupPairsTable).values({ groupId: groupA.id, pairId: groupAPairs[i].id, order: i + 1 });
    await db.insert(standingsTable).values({ groupId: groupA.id, pairId: groupAPairs[i].id, position: i + 1 });
  }

  for (let i = 0; i < groupBPairs.length; i++) {
    await db.insert(groupPairsTable).values({ groupId: groupB.id, pairId: groupBPairs[i].id, order: i + 1 });
    await db.insert(standingsTable).values({ groupId: groupB.id, pairId: groupBPairs[i].id, position: i + 1 });
  }

  // Generate groups for Primera (2 groups of 3)
  const [groupC] = await db.insert(groupsTable).values({ categoryId: catPrimera.id, name: "Grupo A", order: 1 }).returning();
  const [groupD] = await db.insert(groupsTable).values({ categoryId: catPrimera.id, name: "Grupo B", order: 2 }).returning();

  const groupCPairs = createdPrimeraPairs.slice(0, 3);
  const groupDPairs = createdPrimeraPairs.slice(3, 6);

  for (let i = 0; i < groupCPairs.length; i++) {
    await db.insert(groupPairsTable).values({ groupId: groupC.id, pairId: groupCPairs[i].id, order: i + 1 });
    await db.insert(standingsTable).values({ groupId: groupC.id, pairId: groupCPairs[i].id, position: i + 1 });
  }

  for (let i = 0; i < groupDPairs.length; i++) {
    await db.insert(groupPairsTable).values({ groupId: groupD.id, pairId: groupDPairs[i].id, order: i + 1 });
    await db.insert(standingsTable).values({ groupId: groupD.id, pairId: groupDPairs[i].id, position: i + 1 });
  }

  logger.info("Database seeded successfully");
  logger.info("Admin login: admin / admin123");
  logger.info("Operator login: operador / op123");
}
