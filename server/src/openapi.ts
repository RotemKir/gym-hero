import {
  activityDetailQuerySchema,
  activityDetailResponseSchema,
  activityListResponseSchema,
  activityMetricsQuerySchema,
  activityMetricsResponseSchema,
  activityQuerySchema,
  activityTypesResponseSchema,
  createExerciseBodySchema,
  exerciseSchema,
  exerciseWithCountSchema,
  exercisesResponseSchema,
  healthResponseSchema,
  renameExerciseBodySchema,
  createUserBodySchema,
  syncRunSchema,
  syncRunsQuerySchema,
  syncRunsResponseSchema,
  testKeyBodySchema,
  testKeyResponseSchema,
  updateUserBodySchema,
  userSchema,
  usersResponseSchema,
  workoutBodySchema,
  workoutSchema,
} from '@gym-hero/shared';
import { z } from 'zod';
import { workoutFailures } from './routes/workout-failures.ts';

// The Zod schema of a set body already rejects bad set values with a 400, so that 422 is never sent.
const workout422Codes = Object.entries(workoutFailures)
  .filter(([code, { status }]) => status === 422 && code !== 'invalid_set_values')
  .map(([code]) => '`' + code + '`')
  .join(', ');

export type OpenApiDocument = Record<string, unknown>;

type JsonSchema = Record<string, unknown>;

// The error shape every route sends. `details` holds Zod field errors on a 400.
const errorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.string(), z.array(z.string())).optional(),
  }),
});

// Bodies and queries are described as the client sends them, so a transform shows its input.
// Replies are described as the server sends them.
const schemaFor = (schema: z.ZodType, io: 'input' | 'output'): JsonSchema => {
  const { $schema: _dialect, ...rest } = z.toJSONSchema(schema, {
    io,
    unrepresentable: 'any',
  }) as JsonSchema;
  return rest;
};

const jsonContent = (schema: z.ZodType, io: 'input' | 'output') => ({
  'application/json': { schema: schemaFor(schema, io) },
});

const reply = (description: string, schema?: z.ZodType, headers?: Record<string, unknown>) => ({
  description,
  ...(headers && { headers }),
  ...(schema && { content: jsonContent(schema, 'output') }),
});

const failure = (description: string) => reply(description, errorResponseSchema);

const etagHeader = {
  ETag: {
    description: 'The version of the workout, to send back in If-Match.',
    schema: { type: 'string', example: '"3"' },
  },
};

const idParameter = {
  name: 'id',
  in: 'path',
  required: true,
  description: 'The activity id.',
  schema: { type: 'string', format: 'uuid' },
};

const exerciseIdParameter = { ...idParameter, description: 'The exercise id.' };

const userIdParameter = { ...idParameter, description: 'The user id.' };

// The user whose data a route reads. The data routes live under the user.
const userScopeParameter = { ...userIdParameter, name: 'userId' };

const userNotFound = failure('The user does not exist');

// One parameter per property of a query schema.
function queryParameters(schema: z.ZodType) {
  const { properties = {}, required = [] } = schemaFor(schema, 'input') as {
    properties?: Record<string, JsonSchema>;
    required?: string[];
  };
  return Object.entries(properties).map(([name, propertySchema]) => ({
    name,
    in: 'query',
    required: required.includes(name),
    schema: propertySchema,
  }));
}

export function buildOpenApiDocument(version: string): OpenApiDocument {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Gym Hero API',
      version,
      description:
        'Fitness tracker for a few local users, with no login. Errors use the shape `{ "error": { "code", "message", "details?" } }`.',
    },
    paths: {
      '/api/health': {
        get: {
          summary: 'Check that the server and the database are up',
          responses: {
            '200': reply('The server and the database are up', healthResponseSchema),
            '503': failure('The database is not reachable'),
          },
        },
      },
      '/api/users/{userId}/activities': {
        get: {
          summary: 'List the activities of a user, newest first',
          parameters: [userScopeParameter, ...queryParameters(activityQuerySchema)],
          responses: {
            '200': reply('A page of activities', activityListResponseSchema),
            '400': failure('The filters are not valid'),
            '404': userNotFound,
          },
        },
      },
      '/api/users/{userId}/activities/types': {
        get: {
          summary: 'List the activity types the user has',
          parameters: [userScopeParameter],
          responses: {
            '200': reply('The type keys', activityTypesResponseSchema),
            '404': userNotFound,
          },
        },
      },
      '/api/users/{userId}/activities/metrics': {
        get: {
          summary: 'List the metric values of every matching activity of the user, oldest first',
          parameters: [userScopeParameter, ...queryParameters(activityMetricsQuerySchema)],
          responses: {
            '200': reply('The activities with their metrics', activityMetricsResponseSchema),
            '400': failure('The filters are not valid'),
            '404': userNotFound,
          },
        },
      },
      '/api/users/{userId}/activities/{id}': {
        get: {
          summary: 'Get one activity of the user with its neighbours in the filtered order',
          parameters: [
            userScopeParameter,
            idParameter,
            ...queryParameters(activityDetailQuerySchema),
          ],
          responses: {
            '200': reply('The activity', activityDetailResponseSchema),
            '400': failure('The filters are not valid'),
            '404': failure('The user does not exist, or the user has no such activity'),
          },
        },
      },
      '/api/users/{userId}/activities/{id}/workout': {
        get: {
          summary: 'Get the workout of a strength activity of the user',
          parameters: [userScopeParameter, idParameter],
          responses: {
            '200': reply('The workout', workoutSchema, etagHeader),
            '404': failure('The user does not exist, or the user has no such activity'),
          },
        },
        put: {
          summary: 'Replace the whole workout',
          description:
            'Send the ETag of the last read in `If-Match`. A stale version answers 412 so a newer save is never overwritten.',
          parameters: [
            userScopeParameter,
            idParameter,
            {
              name: 'If-Match',
              in: 'header',
              required: true,
              schema: { type: 'string', example: '"3"' },
            },
          ],
          requestBody: { required: true, content: jsonContent(workoutBodySchema, 'input') },
          responses: {
            '200': reply('The saved workout', workoutSchema, etagHeader),
            '400': failure('The body is not valid'),
            '404': failure('The user does not exist, or the user has no such activity'),
            '412': failure('The workout changed since it was read'),
            '422': failure(`The workout breaks a rule. The code names it: ${workout422Codes}.`),
            '428': failure('The If-Match header is missing'),
          },
        },
      },
      '/api/exercises': {
        get: {
          summary: 'List the exercises',
          responses: { '200': reply('The exercises', exercisesResponseSchema) },
        },
        post: {
          summary: 'Create an exercise',
          requestBody: { required: true, content: jsonContent(createExerciseBodySchema, 'input') },
          responses: {
            '201': reply('The exercise was created', exerciseSchema),
            '400': failure('The name must be 1 to 60 characters'),
            '409': failure('An exercise with this name already exists'),
          },
        },
      },
      '/api/exercises/{id}': {
        get: {
          summary: 'Get one exercise with the number of sets that use it',
          parameters: [exerciseIdParameter],
          responses: {
            '200': reply('The exercise', exerciseWithCountSchema),
            '404': failure('The exercise does not exist'),
          },
        },
        patch: {
          summary: 'Rename an exercise',
          parameters: [exerciseIdParameter],
          requestBody: { required: true, content: jsonContent(renameExerciseBodySchema, 'input') },
          responses: {
            '200': reply('The renamed exercise', exerciseWithCountSchema),
            '400': failure('The name must be 1 to 60 characters'),
            '404': failure('The exercise does not exist'),
            '409': failure('Another exercise has this name'),
          },
        },
        delete: {
          summary: 'Remove an exercise that no set uses',
          parameters: [exerciseIdParameter],
          responses: {
            '204': reply('The exercise was removed'),
            '404': failure('The exercise does not exist'),
            '409': failure('Sets use the exercise'),
          },
        },
      },
      '/api/users': {
        get: {
          summary: 'List the users, A to Z',
          description:
            'A user has a name, a masked Garmin key and a sync status: `syncing`, `error`, `synced` or `never`. No reply holds the full key.',
          responses: { '200': reply('The users', usersResponseSchema) },
        },
        post: {
          summary: 'Create a user',
          requestBody: { required: true, content: jsonContent(createUserBodySchema, 'input') },
          responses: {
            '201': reply('The user was created', userSchema),
            '400': failure('The name must be 1 to 60 characters and the key must not be empty'),
            '409': failure('A user with this name already exists'),
          },
        },
      },
      '/api/users/test-key': {
        post: {
          summary: 'Test a Garmin key against Garmin',
          description:
            'Send a typed key, or the id of a user to test the saved key. It saves nothing. Garmin gets a token request and no activity data is read. The call stops after 10 seconds.',
          requestBody: { required: true, content: jsonContent(testKeyBodySchema, 'input') },
          responses: {
            '200': reply('What Garmin answered', testKeyResponseSchema),
            '400': failure('Send either a Garmin key or a user id'),
            '404': failure('The user does not exist'),
          },
        },
      },
      '/api/users/{id}': {
        get: {
          summary: 'Get one user',
          parameters: [userIdParameter],
          responses: {
            '200': reply('The user', userSchema),
            '404': failure('The user does not exist'),
          },
        },
        patch: {
          summary: 'Rename a user or replace the Garmin key',
          description: 'Send at least one of the two fields. Garmin is not called.',
          parameters: [userIdParameter],
          requestBody: { required: true, content: jsonContent(updateUserBodySchema, 'input') },
          responses: {
            '200': reply('The changed user', userSchema),
            '400': failure('Send a valid name or key'),
            '404': failure('The user does not exist'),
            '409': failure('Another user has this name'),
          },
        },
        delete: {
          summary: 'Remove a user',
          parameters: [userIdParameter],
          responses: {
            '204': reply('The user was removed'),
            '404': failure('The user does not exist'),
          },
        },
      },
      '/api/users/{userId}/sync': {
        post: {
          summary: 'Sync activities from Garmin with the key of the user',
          description:
            'A failed sync is a saved result, so it answers 200 with `isSuccess: false`. Only one sync runs at a time, for all users, so a second sync answers 409 whoever it is for.',
          parameters: [userScopeParameter],
          responses: {
            '200': reply('The result of the run', syncRunSchema),
            '404': userNotFound,
            '409': failure('A sync is already running'),
          },
        },
      },
      '/api/users/{userId}/sync-runs': {
        get: {
          summary: 'List the sync runs of the user, newest first',
          parameters: [userScopeParameter, ...queryParameters(syncRunsQuerySchema)],
          responses: {
            '200': reply(
              'The runs of this user and whether a sync runs for this user',
              syncRunsResponseSchema,
            ),
            '400': failure('The limit is not valid'),
            '404': userNotFound,
          },
        },
      },
    },
  };
}
