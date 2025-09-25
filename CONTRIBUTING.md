# Contributing to RAG Kitchen

We welcome contributions to RAG Kitchen! This document outlines the process for contributing to this project.

## Getting Started

1. **Fork the repository** on GitHub
2. **Clone your fork** locally:
   ```bash
   git clone https://github.com/yourusername/rag-kitchen.git
   cd rag-kitchen
   ```
3. **Install dependencies**:
   ```bash
   pnpm install
   ```
4. **Set up your environment**:
   ```bash
   cp env.example .env
   # Edit .env with your API keys
   ```

## Development Workflow

### 1. Create a Branch
```bash
git checkout -b feature/your-feature-name
# or
git checkout -b fix/your-bug-fix
```

### 2. Make Changes
- Write clean, well-documented code
- Follow the existing code style and conventions
- Add tests for new functionality
- Update documentation as needed

### 3. Test Your Changes
```bash
# Run all tests
pnpm test

# Run linting
pnpm lint

# Test the full pipeline
pnpm dev
```

### 4. Commit Your Changes
We use conventional commits. Please format your commit messages as:
```
type(scope): description

[optional body]

[optional footer]
```

Types:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes
- `refactor`: Code refactoring
- `test`: Adding or updating tests
- `chore`: Maintenance tasks

Examples:
```bash
git commit -m "feat(retriever): add FAISS fallback for Qdrant"
git commit -m "fix(pipeline): handle empty retrieval results"
git commit -m "docs(readme): update installation instructions"
```

### 5. Push and Create PR
```bash
git push origin feature/your-feature-name
```

Then create a Pull Request on GitHub.

## Code Style Guidelines

### TypeScript
- Use TypeScript for all new code
- Provide proper type annotations
- Use interfaces for object types
- Prefer `const` over `let` where possible

### Code Organization
- Keep functions small and focused
- Use meaningful variable and function names
- Add JSDoc comments for public APIs
- Organize imports: external libraries first, then internal modules

### Error Handling
- Use proper error handling with try/catch
- Provide meaningful error messages
- Log errors appropriately
- Fail gracefully when possible

## Package Structure

```
packages/
├── retriever/     # Retrieval implementations
├── ranker/        # Reranking algorithms
├── compressor/    # Context compression
├── generator/     # Answer generation
├── pipeline/      # End-to-end orchestration
└── evals/         # Evaluation metrics
```

### Adding New Retrievers

1. Implement the `Retriever` interface
2. Add comprehensive tests
3. Update documentation
4. Add configuration options

Example:
```typescript
export class NewRetriever implements Retriever {
  async retrieve(query: string, k: number): Promise<SearchResult[]> {
    // Implementation
  }
  
  // Other required methods...
}
```

### Adding New Metrics

1. Add to `packages/evals/src/metrics.ts`
2. Include unit tests
3. Update evaluation scripts
4. Document the metric

## Testing Guidelines

### Unit Tests
- Write tests for all new functionality
- Use descriptive test names
- Test edge cases and error conditions
- Maintain high test coverage

### Integration Tests
- Test component interactions
- Verify end-to-end workflows
- Test with real data when possible

### Running Tests
```bash
# Run all tests
pnpm test

# Run tests for specific package
pnpm --filter @rag-kitchen/retriever test

# Run tests in watch mode
pnpm test --watch
```

## Documentation

### Code Documentation
- Add JSDoc comments for all public APIs
- Include usage examples in comments
- Document complex algorithms and logic

### README Updates
- Update README.md for new features
- Include configuration examples
- Update installation instructions if needed

### Architecture Documentation
- Document design decisions
- Explain trade-offs and alternatives considered
- Update architecture diagrams if needed

## Pull Request Guidelines

### Before Submitting
- [ ] Tests pass locally
- [ ] Code is properly formatted
- [ ] Documentation is updated
- [ ] Commit messages follow conventions
- [ ] PR description explains the changes

### PR Description Template
```markdown
## Description
Brief description of the changes.

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests pass
- [ ] Manual testing performed

## Checklist
- [ ] Code follows project style guidelines
- [ ] Self-review completed
- [ ] Documentation updated
- [ ] No breaking changes (or clearly documented)
```

## Release Process

### Versioning
We use semantic versioning (SemVer):
- **MAJOR**: Breaking changes
- **MINOR**: New features (backward compatible)
- **PATCH**: Bug fixes (backward compatible)

### Release Steps
1. Update version in `package.json`
2. Update CHANGELOG.md
3. Create release PR
4. Tag release after merge
5. Publish to npm (if applicable)

## Community Guidelines

### Code of Conduct
- Be respectful and inclusive
- Provide constructive feedback
- Help newcomers get started
- Focus on the technical merits

### Getting Help
- Check existing issues and discussions
- Ask questions in GitHub Discussions
- Join our community chat (if available)
- Read the documentation thoroughly

### Reporting Issues
When reporting bugs:
1. Check if the issue already exists
2. Provide a clear description
3. Include reproduction steps
4. Add relevant logs and error messages
5. Specify your environment details

### Feature Requests
When requesting features:
1. Explain the use case
2. Describe the expected behavior
3. Consider implementation complexity
4. Discuss alternatives

## Recognition

Contributors will be:
- Added to the contributors list
- Mentioned in release notes for significant contributions
- Credited in documentation for major features

Thank you for contributing to RAG Kitchen! 🚀
