import { parseFieldErrors } from './parseFieldErrors';
import { ApiError } from '../types/ApiError';

const USERNAME_MESSAGE = 'Username may only contain letters, digits, underscore, dot, or dash.';

describe('parseFieldErrors', () => {
  it('with a FastEndpoints ProblemDetails errors array, returns path, reason and code', () => {
    const body = { status: 400, errors: [{ name: 'username', reason: USERNAME_MESSAGE, code: 'USERNAME_CHARSET' }] };

    const result = parseFieldErrors(body);

    expect(result).toEqual([{ path: 'username', message: USERNAME_MESSAGE, code: 'USERNAME_CHARSET' }]);
  });

  it('with the FastEndpoints default map, returns one error per message without a code', () => {
    const body = { statusCode: 400, message: 'One or more errors occurred!', errors: { username: [USERNAME_MESSAGE, 'Too short.'] } };

    const result = parseFieldErrors(body);

    expect(result).toEqual([
      { path: 'username', message: USERNAME_MESSAGE },
      { path: 'username', message: 'Too short.' },
    ]);
  });

  it('with an ASP.NET ValidationProblemDetails map, camel-cases every path segment', () => {
    const body = { title: 'One or more validation errors occurred.', status: 400, errors: { 'Lines[0].Amount': ['Must be positive.'] } };

    const result = parseFieldErrors(body);

    expect(result).toEqual([{ path: 'lines[0].amount', message: 'Must be positive.' }]);
  });

  it('with the invoice-core FieldError list, keeps path and message', () => {
    const body = { errors: [{ path: 'lines[1].vatRate', message: 'Unknown VAT rate.' }] };

    const result = parseFieldErrors(body);

    expect(result).toEqual([{ path: 'lines[1].vatRate', message: 'Unknown VAT rate.' }]);
  });

  it('with a ClassifiedError or BffRequestError carrying the 400 body, reads its body', () => {
    const thrown = { status: 400, message: 'Bad Request', body: { errors: { username: [USERNAME_MESSAGE] } } };

    const result = parseFieldErrors(thrown);

    expect(result).toEqual([{ path: 'username', message: USERNAME_MESSAGE }]);
  });

  it('with an axios error, reads response.data', () => {
    const thrown = { message: 'Request failed', response: { status: 400, data: { errors: { email: ['Invalid email.'] } } } };

    const result = parseFieldErrors(thrown);

    expect(result).toEqual([{ path: 'email', message: 'Invalid email.' }]);
  });

  it('with an ApiError whose details is the 422 body, reads details', () => {
    const thrown = new ApiError({ status: 422, message: 'Unprocessable', details: { errors: [{ name: 'Email', reason: 'Taken.' }] } });

    const result = parseFieldErrors(thrown);

    expect(result).toEqual([{ path: 'email', message: 'Taken.' }]);
  });

  it('with a JSON string body, parses it', () => {
    const thrown = { status: 400, body: JSON.stringify({ errors: { username: [USERNAME_MESSAGE] } }) };

    const result = parseFieldErrors(thrown);

    expect(result).toEqual([{ path: 'username', message: USERNAME_MESSAGE }]);
  });

  it('with a 500 that carries an errors map, returns none', () => {
    const thrown = { status: 500, body: { errors: { username: [USERNAME_MESSAGE] } } };

    const result = parseFieldErrors(thrown);

    expect(result).toEqual([]);
  });

  it('with a 409 that carries only errorCode, returns none', () => {
    const thrown = { status: 409, body: { errorCode: 'UsernameTaken', message: 'Taken.' } };

    const result = parseFieldErrors(thrown);

    expect(result).toEqual([]);
  });

  it('with a 400 that carries only errorCode, returns none', () => {
    const body = { errorCode: 'ValidationFailed', message: 'Bad request.' };

    const result = parseFieldErrors(body);

    expect(result).toEqual([]);
  });

  it('with a non-JSON body, returns none', () => {
    const thrown = { status: 400, body: '<html>Bad Gateway</html>' };

    const result = parseFieldErrors(thrown);

    expect(result).toEqual([]);
  });

  it('with a plain Error, null or a string, returns none', () => {
    const inputs: unknown[] = [new Error('Network Error'), null, 'oops'];

    const result = inputs.map(parseFieldErrors);

    expect(result).toEqual([[], [], []]);
  });

  it('with blank messages and non-record items, skips them', () => {
    const body = { errors: [{ name: 'username', reason: '' }, 'junk', { name: 'email', reason: 'Invalid email.' }] };

    const result = parseFieldErrors(body);

    expect(result).toEqual([{ path: 'email', message: 'Invalid email.' }]);
  });
});
