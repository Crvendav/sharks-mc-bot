
import 'dotenv/config';
import {
  Client,
  GatewayIntentBits,
  Events,
  ActivityType
} from 'discord.js';
import db from '../../database/src/database.js';

const token = process.env.DISCORD_TOKEN;

if (!token) {
  console.error('Missing DISCORD_TOKEN in environment configuration.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const secretValues = Object.values(process.env)
  .filter((value) => typeof value === 'string' && value.length > 0);

const upsertGuildStatement = db.prepare(`
  INSERT INTO guilds (guild_id, name)
  VALUES (?, ?)
  ON CONFLICT(guild_id) DO UPDATE SET
    name = excluded.name,
    updated_at = CURRENT_TIMESTAMP
`);

const ensureGuildSettingsStatement = db.prepare(`
  INSERT INTO guild_settings (guild_id)
  VALUES (?)
  ON CONFLICT(guild_id) DO NOTHING
`);

const registerGuild = db.transaction((guildId, guildName) => {
  upsertGuildStatement.run(guildId, guildName);
  ensureGuildSettingsStatement.run(guildId);
});

function safeErrorDetails(error) {
  const raw = error && typeof error === 'object'
    ? [
        error.name,
        error.message,
        error.code,
        error.status,
        error.statusCode
      ].filter((value) => value !== undefined)
    : [String(error)];

  let details = raw.map(String).join(' | ');
  for (const secret of secretValues) {
    if (secret.length >= 8) {
      details = details.split(secret).join('[REDACTED]');
    }
  }
  details = details
    .replace(/(bot|bearer|authorization|token|password|secret)\s*[=:]\s*\S+/gi, '$1=[REDACTED]')
    .replace(/[\w-]{24}\.[\w-]{6}\.[\w-]{27}/g, '[REDACTED]');
  return details;
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`🦈 ${readyClient.user.tag} is online!`);

  try {
    for (const guild of readyClient.guilds.cache.values()) {
      registerGuild(guild.id, guild.name);
    }
  } catch (error) {
    console.error(`[database] guild registration failed: ${safeErrorDetails(error)}`);
  }

  readyClient.user.setPresence({
    activities: [{
      name: 'Sharks MC | /help',
      type: ActivityType.Playing
    }],
    status: 'online'
  });
});

client.on(Events.InteractionCreate, async (interaction) => {
  console.log(`[interaction] received id=${interaction.id} type=${interaction.type}`);

  if (!interaction.isChatInputCommand()) return;

  console.log(`[interaction] slash command=${interaction.commandName} id=${interaction.id}`);

  if (interaction.commandName === 'help') {
    try {
      await interaction.reply({
        content: [
          '🦈 **SHARKS MC BOT**',
          '',
          'Welcome to the Sharks MC management bot!',
          'More features are coming soon.'
        ].join('\n'),
        ephemeral: true
      });
    } catch (error) {
      console.error(`[interaction] /help reply failed id=${interaction.id}: ${safeErrorDetails(error)}`);
    }
  }
});

client.login(token);