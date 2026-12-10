module.exports = function(api) {
  api.cache(true);
  return {
    // Expo automatically configures the Worklets Babel plugin.
    presets: [
      [
        'babel-preset-expo',
        {
          unstable_transformImportMeta: true,
        },
      ],
    ],
  };
};

