const REMEMBERED = 16;

/** The answers to the last new houses. A browser sends a `POST` again by itself when its connection closed too early. */
interface Repeats<Answer> {
  /** What the first request with this key and id was answered, or else what `make` answers. A failure isn't kept. */
  answer: (key: string, id: string, make: () => Promise<Answer>) => Promise<Answer>;
}

export function rememberRepeats<Answer>(): Repeats<Answer> {
  const answers = new Map<string, Promise<Answer>>();

  const start = (name: string, make: () => Promise<Answer>): Promise<Answer> => {
    const answer = make().then(
      (made) => {
        // Only a house that was made takes the place of an older one.
        const [oldest] = answers.keys();
        if (answers.size > REMEMBERED && oldest !== undefined) answers.delete(oldest);
        return made;
      },
      (error: unknown) => {
        answers.delete(name);
        throw error;
      },
    );
    answers.set(name, answer);
    return answer;
  };

  return {
    answer: async (key, id, make) => {
      const name = JSON.stringify([key, id]);
      for (let first = answers.get(name); first !== undefined; first = answers.get(name)) {
        try {
          return await first;
        } catch {
          // It is forgotten by now. Of those that waited for it, one starts, and the others wait for that one.
        }
      }
      return start(name, make);
    },
  };
}
