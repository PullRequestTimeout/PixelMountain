import { defineParams } from "@sveltejs/kit/params";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// Anything else is a 404 before it reaches the database
export const params = defineParams({
	uuid: (param) => (UUID.test(param) ? param : undefined)
});
