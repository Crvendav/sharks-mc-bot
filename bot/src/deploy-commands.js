import 'dotenv/config';
import { REST, Routes, SlashCommandBuilder } from 'discord.js';

const commands = [
  new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show all Sharks MC bot commands')
];

const token = process.env.DISCORD_TOKEN?.trim();

if (!token) {
  console.error('DISCORD_TOKEN is missing. Set it in the environment before registering commands.');
  process.exitCode = 1;
} else {
  const rest = new REST({ version: '10' }).setToken(token);

  try {
    console.log('Registering Sharks MC slash commands...');

    await rest.put(
      Routes.applicationGuildCommands(
        '1585021376979406892',
        '1584994021330395198'
      ),
      { body: commands.map(command => command.toJSON()) }
    );

    console.log('🦈 Slash commands registered successfully!');
  } catch (error) {
    const status =
      error?.status ??
      error?.statusCode ??
      error?.response?.status ??
      'unknown';

    const rawError = error?.rawError;
    let details;

    if (typeof rawError === 'string') {
      details = { message: rawError };
    } else if (rawError && typeof rawError === 'object') {
      details = {
        ...(typeof rawError.code !== 'undefined' && { code: rawError.code }),
        ...(typeof rawError.message !== 'undefined' && { message: rawError.message }),
        ...(typeof rawError.errors !== 'undefined' && { errors: rawError.errors })
      };
    } else {
      details = {
        ...(typeof error?.code !== 'undefined' && { code: error.code }),
        ...(typeof error?.message !== 'undefined' && { message: error.message })
      };
    }

    const redactToken = value => {
      if (typeof value === 'string') {
        return value.split(token).join('[REDACTED]');
      }
      return value;
    };

    const sanitizeDetails = (value, seen = new WeakSet()) => {
      if (typeof value === 'string') {
        return redactToken(value);
      }
      if (value === null || typeof value === 'boolean' || typeof value === 'number') {
        return value;
      }
      if (typeof value === 'undefined') {
        return '[omitted]';
      }
      if (typeof value !== 'object') {
        return '[omitted]';
      }
      if (seen.has(value)) {
        return '[omitted]';
      }
      seen.add(value);

      if (Array.isArray(value)) {
        return value.map(item => sanitizeDetails(item, seen));
      }

      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [
          redactToken(key),
          sanitizeDetails(item, seen)
        ])
      );
    };

    let safeDetails;
    try {
      safeDetails = JSON.stringify(sanitizeDetails(details));
    } catch {
      safeDetails = '{"message":"Discord API returned details that could not be displayed safely."}';
    }

    console.error(`Command registration failed. HTTP status: ${status}`);
    console.error(`Discord API error details: ${safeDetails}`);
    process.exitCode = 1;
  }
}
