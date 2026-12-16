/** Safe to import as types from client components; contains no catalog data. */
export type Place = Readonly<{
  id: string;
  province: string;
  departmentId: string;
  department: string;
  name: string;
  kind: "locality" | "neighborhood";
  /** Only for a census locality and its namesake entity in one department. */
  distinction?: "census" | "entity";
}>;

export type Department = Readonly<{
  id: string;
  province: string;
  name: string;
}>;

export type PlaceSearch = {
  province: string;
  departmentId?: string;
  query?: string;
  limit?: number;
};
