import React from "react";
import moment from "moment";
import { fetchUsers, type User } from "../lib/api";

export function App() {
  const [users, setUsers] = React.useState<User[]>([]);

  React.useEffect(() => {
    fetchUsers().then(setUsers);
  }, []);

  return (
    <main>
      <h1>Haunted Repo</h1>
      <p>Last summoned {moment().format("LLL")}</p>
      <ul>
        {users.map((u) => (
          <li key={u.id}>{u.name}</li>
        ))}
      </ul>
    </main>
  );
}
