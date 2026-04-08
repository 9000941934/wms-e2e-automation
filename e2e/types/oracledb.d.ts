// TypeScript module declaration for oracledb (missing @types/oracledb)
declare module 'oracledb' {
	// Minimal Connection type for type safety
	export interface Connection {
		execute: (...args: any[]) => Promise<any>;
		close: () => Promise<void>;
		// Add more methods as needed for your usage
	}
	export const OUT_FORMAT_OBJECT: number;
	export function getConnection(...args: any[]): Promise<Connection>;
}
}