import { v4 as uuidv4 } from 'uuid';

/**
 * Test Data Factory - Generates realistic test data for various scenarios.
 */
export class DataFactory {
  /**
   * Generate a unique user with all fields.
   */
  static user(overrides?: Partial<UserData>): UserData {
    const id = this.randomInt(1, 10000);
    return {
      id,
      name: `Test User ${id}`,
      email: `testuser${id}@example.com`,
      username: `user_${id}`,
      password: `SecureP@ss${id}!`,
      phone: `+1-555-${this.randomInt(100, 999)}-${this.randomInt(1000, 9999)}`,
      ...overrides,
    };
  }

  /**
   * Generate a unique todo item.
   */
  static todo(overrides?: Partial<TodoData>): TodoData {
    return {
      id: this.randomInt(1, 10000),
      title: `Todo ${uuidv4().substring(0, 8)}`,
      completed: false,
      userId: this.randomInt(1, 10),
      ...overrides,
    };
  }

  /**
   * Generate a unique post.
   */
  static post(overrides?: Partial<PostData>): PostData {
    return {
      id: this.randomInt(1, 10000),
      userId: this.randomInt(1, 10),
      title: `Test Post ${uuidv4().substring(0, 8)}`,
      body: 'This is a test post body with sufficient content for validation purposes.',
      ...overrides,
    };
  }

  /**
   * Generate a unique comment.
   */
  static comment(overrides?: Partial<CommentData>): CommentData {
    return {
      id: this.randomInt(1, 10000),
      postId: this.randomInt(1, 100),
      name: `Comment ${uuidv4().substring(0, 8)}`,
      email: `commenter${this.randomInt(1, 1000)}@example.com`,
      body: 'This is a test comment for validation.',
      ...overrides,
    };
  }

  /**
   * Generate a batch of items.
   */
  static batch<T>(factory: (index: number) => T, count: number): T[] {
    return Array.from({ length: count }, (_, i) => factory(i));
  }

  /**
   * Generate a unique string identifier.
   */
  static uniqueId(): string {
    return uuidv4();
  }

  /**
   * Generate a random integer in range [min, max].
   */
  static randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /**
   * Generate a timestamp string.
   */
  static timestamp(): string {
    return new Date().toISOString();
  }
}

export interface UserData {
  id: number;
  name: string;
  email: string;
  username: string;
  password: string;
  phone?: string;
}

export interface TodoData {
  id: number;
  title: string;
  completed: boolean;
  userId: number;
}

export interface PostData {
  id: number;
  userId: number;
  title: string;
  body: string;
}

export interface CommentData {
  id: number;
  postId: number;
  name: string;
  email: string;
  body: string;
}
