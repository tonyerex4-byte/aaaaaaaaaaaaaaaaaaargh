const clearStoredAccessToken = () => {
	window.localStorage.removeItem('base44_access_token');
	window.localStorage.removeItem('token');
};

export const appParams = {
	get token() {
		return typeof window !== 'undefined'
			? window.localStorage.getItem('base44_access_token')
			: null;
	},
	appId: typeof import.meta !== 'undefined' ? import.meta.env?.VITE_APP_ID || '' : '',
	clearStoredAccessToken,
};
