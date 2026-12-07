export type User={
    id:string;
    name:string;
    email:string;
    passwordHash:string;
}

export type PublicUser=Omit<User,"passwordHash">;

export function toPublicUser(user: User): PublicUser {
  const { passwordHash, ...rest } = user;
  return rest;
}
