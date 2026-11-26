// axios 0.21 has known advisories (for example CVE-2021-3749 and CVE-2023-45857).
// Graft's Security Watch flags it, and Stage 2 lists this file in axios's blast radius.
import axios from "axios";
import { debounce } from "lodash";

export interface User {
  id: number;
  name: string;
}

export async function fetchUsers(): Promise<User[]> {
  const res = await axios.get<User[]>("https://jsonplaceholder.typicode.com/users");
  return res.data;
}

export const debouncedFetchUsers = debounce(fetchUsers, 300);
