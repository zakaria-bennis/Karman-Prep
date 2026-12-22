const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Whether an address holds an id the database can look for at all. */
export const isUuid = (id: string): boolean => UUID.test(id);
