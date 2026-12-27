module.exports = {
	plugins: {
		'@tailwindcss/postcss': {},
		// Tailwind only prefixes the files it compiles; the other stylesheets still need this.
		autoprefixer: {},
	},
}
