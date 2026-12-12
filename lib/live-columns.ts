// Plain module (not "use client") so server components can import it too.
// "*" so the host screen still loads on a database without the newer
// columns (question_pool, random_names from migration 0010).
export const HOST_GAME_COLUMNS = "*";
