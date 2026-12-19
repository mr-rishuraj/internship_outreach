/** Version shown by /health. npm sets npm_package_version when started through an npm script. */
export const APP_VERSION = process.env.npm_package_version ?? '0.0.0'
