export interface User {
  firstName: string;
  lastName: string;
  age: number;
  email: string;
  department: string;
  address: {
    city: string;
    country: string;
  };
  employment: {
    startDate: string;
  };
  annualSalary: number;
  note?: string;
  greetCount?: number;
}
