import type { User } from "./types";

const FIRST_NAMES = [
  "Aarav",
  "Ananya",
  "Rohan",
  "Priya",
  "Kabir",
  "Sanya",
  "Aditya",
  "Diya",
  "Rahul",
  "Isha",
  "Vikram",
  "Meera",
  "Arjun",
  "Neha",
  "Yash",
  "Kavya",
  "Siddharth",
  "Pooja",
  "Manish",
  "Sneha",
];

const LAST_NAMES = [
  "Joshi",
  "Sharma",
  "Deshmukh",
  "Patil",
  "Mehta",
  "Verma",
  "Kulkarni",
  "Nair",
  "Singh",
  "Gupta",
  "Shinde",
  "Rao",
  "Chavan",
  "Mishra",
  "Gawde",
  "Sawant",
  "More",
  "Kadam",
  "Jadhav",
  "Bhosale",
];

const DEPARTMENTS = [
  "Engineering",
  "Design",
  "Product",
  "Marketing",
  "Sales",
  "Support",
];

const LOCATIONS = [
  { city: "Pune", country: "India" },
  { city: "Mumbai", country: "India" },
  { city: "Bengaluru", country: "India" },
  { city: "Delhi", country: "India" },
  { city: "Hyderabad", country: "India" },
  { city: "Chennai", country: "India" },
];

/**
 * Generates a deterministic array of mock users for stress-testing sorting and filtering.
 * Default count (2,500) represents the comfortable sweet spot for non-virtualized DOM tables.
 */
export function generateMockUsers(count = 2500): User[] {
  return Array.from({ length: count }, (_, index) => {
    const first = FIRST_NAMES[index % FIRST_NAMES.length];
    const last =
      LAST_NAMES[Math.floor(index / FIRST_NAMES.length) % LAST_NAMES.length];
    // Append index suffix so composite rowKey stays 100% unique across thousands of rows
    const suffix =
      Math.floor(index / (FIRST_NAMES.length * LAST_NAMES.length)) + 1;
    const firstName = suffix > 1 ? `${first} ${suffix}` : first;
    const lastName = last;
    const emailName = `${firstName}.${lastName}`
      .toLowerCase()
      .replace(/\s+/g, ".");
    const location = LOCATIONS[index % LOCATIONS.length];
    const startDate = new Date(
      Date.UTC(2016, 0, 1 + ((index * 37) % 3650)),
    )
      .toISOString()
      .slice(0, 10);

    return {
      firstName,
      lastName,
      age: 20 + (index % 45), // Ages 20 to 64
      email: `${emailName}.${index + 1}@example.com`,
      department: DEPARTMENTS[index % DEPARTMENTS.length],
      address: location,
      employment: { startDate },
      annualSalary: 45000 + ((index * 137) % 85000),
    };
  });
}

// Comfortable sweet spot for unvirtualized DOM rendering (2,500 rows)
export const MOCK_USERS: User[] = generateMockUsers(2500);
